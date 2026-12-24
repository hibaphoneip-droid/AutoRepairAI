"""Phone-to-phone file transfer through the PC using ADB.

Safety rules:
- Source folders come only from the fixed allowlist below.
- Destination is limited to /sdcard/... shared storage.
- The user must approve the transfer before it starts.
- Files already on the destination are skipped unless overwrite=True.
"""
import ctypes
import os
import posixpath
import shlex
import shutil
import subprocess
import tempfile
import threading
import time
import uuid
from pathlib import Path
from typing import Any

from . import db
from .adapters.android import adb_path, devices
from .policy import approval_required

SAFE_ROOTS = [
    ("DCIM", "/sdcard/DCIM"),
    ("Pictures", "/sdcard/Pictures"),
    ("Download", "/sdcard/Download"),
    ("Documents", "/sdcard/Documents"),
    ("Movies", "/sdcard/Movies"),
    ("Music", "/sdcard/Music"),
    ("WhatsApp", "/sdcard/WhatsApp"),
]
SEPARATE_BASE = "/sdcard/AutoRepairTransfer"

_jobs: dict[str, dict[str, Any]] = {}
_jobs_lock = threading.Lock()


def _adb(serial: str, *args: str, timeout: int = 600) -> subprocess.CompletedProcess:
    adb = adb_path()
    if not adb:
        raise RuntimeError("ADB غير مثبت أو غير موجود في PATH.")
    return subprocess.run([adb, "-s", serial, *args], capture_output=True, text=True,
                          encoding="utf-8", errors="replace", timeout=timeout, shell=False)


def _shell(serial: str, command: str, timeout: int = 120) -> str:
    p = _adb(serial, "shell", command, timeout=timeout)
    if p.returncode != 0:
        raise RuntimeError((p.stderr or p.stdout or f"exit={p.returncode}").strip()[-500:])
    return p.stdout.strip()


def _ready_serials() -> set[str]:
    return {d["id"] for d in devices()}


def _validate_path(path: str) -> str:
    path = posixpath.normpath(path)
    if ".." in path.split("/"):
        raise ValueError("مسار غير مسموح.")
    allowed = {root for _, root in SAFE_ROOTS}
    if path not in allowed:
        raise ValueError("المجلد غير موجود في قائمة السماح.")
    return path


def _human_size(kb: float) -> str:
    for unit in ("KB", "MB", "GB", "TB"):
        if kb < 1024 or unit == "TB":
            return f"{kb:.1f} {unit}"
        kb /= 1024
    return f"{kb:.1f} TB"


def _drive_info(path: str) -> dict[str, Any]:
    try:
        u = shutil.disk_usage(path)
        total, free = u.total, u.free
    except OSError:
        total = free = 0
    return {"total": total, "free": free,
            "size": _human_size(total / 1024) if total else "—",
            "free_text": _human_size(free / 1024) if total else "—"}


def list_targets() -> dict[str, Any]:
    """Local destinations: common computer folders and removable USB drives."""
    home = Path.home()
    folders = []
    for name, label in (("Desktop", "سطح المكتب"), ("Documents", "المستندات"),
                        ("Downloads", "التنزيلات"), ("Pictures", "الصور"),
                        ("Videos", "مقاطع الفيديو")):
        p = home / name
        if p.is_dir():
            folders.append({"name": label, "path": str(p)})
    drives: list[dict[str, Any]] = []
    if os.name == "nt":
        try:
            k32 = ctypes.windll.kernel32
            k32.GetDriveTypeW.argtypes = [ctypes.c_wchar_p]
            k32.GetDriveTypeW.restype = ctypes.c_uint
            k32.GetVolumeInformationW.argtypes = [
                ctypes.c_wchar_p, ctypes.c_wchar_p, ctypes.c_uint,
                ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p,
                ctypes.c_wchar_p, ctypes.c_uint]
            k32.GetVolumeInformationW.restype = ctypes.c_int
            mask = k32.GetLogicalDrives()
            for i in range(26):
                if not (mask & (1 << i)):
                    continue
                root = chr(65 + i) + ":\\"
                if k32.GetDriveTypeW(root) != 2:  # DRIVE_REMOVABLE = USB flash drive
                    continue
                buf = ctypes.create_unicode_buffer(261)
                k32.GetVolumeInformationW(root, buf, 261, None, None, None, None, 0)
                info = _drive_info(root)
                drives.append({"path": root, "label": buf.value or "USB", **info})
        except Exception:
            pass
    else:
        seen: set[str] = set()
        for base in (Path("/media"), Path("/run/media"), Path("/Volumes")):
            if not base.is_dir():
                continue
            for cand in sorted(base.glob("*") + base.glob("*/*")):
                if not cand.is_dir():
                    continue
                key = str(cand)
                if key in seen:
                    continue
                seen.add(key)
                info = _drive_info(key)
                if info["total"]:
                    drives.append({"path": key, "label": cand.name, **info})
    return {"folders": folders, "drives": drives}


def _validate_target_path(target_type: str, target_path: str) -> str:
    raw = (target_path or "").strip()
    if not raw:
        raise ValueError("اختر مسار الوجهة أولاً.")
    p = Path(raw).expanduser()
    if not p.is_absolute():
        raise ValueError("مسار الوجهة يجب أن يكون مساراً كاملاً.")
    resolved = p.resolve()
    if target_type == "usb":
        drives = list_targets()["drives"]
        if not any(os.path.normcase(d["path"].rstrip("\\/")) == os.path.normcase(str(resolved).rstrip("\\/"))
                   for d in drives):
            raise ValueError("ذاكرة USB المحددة غير متصلة الآن.")
    if not resolved.is_dir():
        raise ValueError("مجلد الوجهة غير موجود.")
    if not os.access(resolved, os.W_OK):
        raise ValueError("لا توجد صلاحية للكتابة في مجلد الوجهة.")
    return str(resolved)


def list_folders(serial: str) -> dict[str, Any]:
    serial = (serial or "").strip()
    if serial not in _ready_serials():
        raise ValueError("الهاتف المصدر غير متصل أو غير جاهز عبر ADB.")
    found = []
    for name, path in SAFE_ROOTS:
        q = shlex.quote(path)
        try:
            exists = _shell(serial, f"[ -d {q} ] && echo yes || echo no", timeout=20) == "yes"
        except Exception:
            exists = False
        if not exists:
            continue
        size_kb = 0
        files = 0
        try:
            du = _shell(serial, f"du -sk {q} 2>/dev/null", timeout=60)
            if du:
                size_kb = int(du.split()[0])
        except Exception:
            pass
        try:
            cnt = _shell(serial, f"ls -1 {q} 2>/dev/null | wc -l", timeout=20)
            files = int(cnt.split()[0]) if cnt else 0
        except Exception:
            pass
        found.append({"name": name, "path": path, "size": _human_size(size_kb),
                      "size_kb": size_kb, "items": files})
    return {"serial": serial, "folders": found}


def _set(job: dict, **fields):
    with _jobs_lock:
        job.update(fields)
        job["updated_at"] = time.time()


def _add_log(job: dict, message: str):
    with _jobs_lock:
        job["log"].append({"time": time.time(), "message": message})
        if len(job["log"]) > 200:
            del job["log"][:-200]


def get_job(job_id: str) -> dict[str, Any] | None:
    with _jobs_lock:
        job = _jobs.get(job_id)
        if not job:
            return None
        return {k: v for k, v in job.items() if k != "cancel"}


def start_job(source: str, destination: str, folders: list[str], mode: str = "separate",
              overwrite: bool = False, approved: bool = False,
              target_type: str = "phone", target_path: str = "") -> dict[str, Any]:
    source, destination = (source or "").strip(), (destination or "").strip()
    if target_type not in {"phone", "computer", "usb"}:
        raise ValueError("نوع الوجهة غير معروف.")
    if approval_required("android_transfer") and not approved:
        raise ValueError("نقل البيانات يتطلب موافقة صريحة على أن الجهاز ملكك أو لديك إذن مالكه.")
    ready = _ready_serials()
    if source not in ready:
        raise ValueError("الهاتف المصدر غير متصل أو غير جاهز عبر ADB.")
    if target_type == "phone":
        if destination not in ready:
            raise ValueError("الهاتف الهدف غير متصل أو غير جاهز عبر ADB.")
        if source == destination:
            raise ValueError("اختر هاتفين مختلفين للمصدر والهدف.")
        local_path = ""
        target_label = target_type
    else:
        destination = ""
        local_path = _validate_target_path(target_type, target_path)
        target_label = target_type
    if not folders:
        raise ValueError("اختر مجلداً واحداً على الأقل.")
    if len(folders) > len(SAFE_ROOTS):
        raise ValueError("عدد المجلدات غير مسموح.")
    safe_folders = [_validate_path(f) for f in folders]
    if mode not in {"separate", "same"}:
        raise ValueError("وضع الوجهة غير معروف.")
    with _jobs_lock:
        busy = any(j["state"] in {"running", "queued"} for j in _jobs.values())
    if busy:
        raise ValueError("يوجد نقل بيانات آخر قيد التنفيذ؛ انتظر حتى ينتهي.")

    job: dict[str, Any] = {
        "id": uuid.uuid4().hex[:12], "state": "queued", "source": source,
        "destination": destination, "target_type": target_type,
        "target_label": target_label, "target_path": local_path,
        "folders": safe_folders, "mode": mode,
        "overwrite": bool(overwrite), "total_files": 0, "done_files": 0,
        "skipped_files": 0, "failed_files": 0, "bytes_total": 0, "bytes_done": 0,
        "current": "", "log": [], "summary": None, "error": None,
        "cancel": False, "started_at": time.time(), "finished_at": None,
    }
    with _jobs_lock:
        _jobs[job["id"]] = job
    threading.Thread(target=_worker, args=(job,), daemon=True).start()
    return {"job_id": job["id"], "state": "running"}


def cancel_job(job_id: str) -> dict[str, Any]:
    with _jobs_lock:
        job = _jobs.get(job_id)
        if not job:
            raise ValueError("مهمة النقل غير موجودة.")
        if job["state"] != "running":
            return {"ok": False, "state": job["state"], "message": "المهمة انتهت بالفعل."}
        job["cancel"] = True
    return {"ok": True, "state": "cancelling", "message": "سيتم الإيقاف بعد الملف الحالي."}


def _target_display(job: dict[str, Any]) -> str:
    return str(job["target_path"]) if job["target_type"] != "phone" else job["destination"]


def _copy_to_local(job: dict[str, Any], staged: list[tuple[str, Path, str]],
                   summary: dict[str, Any]):
    root = Path(job["target_path"]) / "AutoRepairTransfer"
    try:
        root.mkdir(parents=True, exist_ok=True)
    except OSError as e:
        raise RuntimeError(f"تعذر إنشاء مجلد الوجهة: {e}")
    where = "USB" if job["target_type"] == "usb" else "الكمبيوتر"
    for name, stage, _remote_root in staged:
        if job["cancel"]:
            break
        files = _collect_files(stage)
        base = root / name
        folder_stat = {"name": name, "files": 0, "bytes": 0, "skipped": 0, "failed": 0}
        _set(job, current="نسخ " + name + " إلى " + where + "…")
        _add_log(job, f"نسخ {name} إلى {base}")
        for local_file, rel in files:
            if job["cancel"]:
                break
            try:
                size = local_file.stat().st_size
                dest = base.joinpath(*rel.split("/"))
                dest.parent.mkdir(parents=True, exist_ok=True)
                if dest.exists() and not job["overwrite"]:
                    with _jobs_lock:
                        job["done_files"] += 1
                        job["bytes_done"] += size
                        job["skipped_files"] += 1
                    folder_stat["skipped"] += 1
                    folder_stat["files"] += 1
                    continue
                _set(job, current=rel)
                shutil.copy2(local_file, dest)
                with _jobs_lock:
                    job["done_files"] += 1
                    job["bytes_done"] += size
                folder_stat["files"] += 1
                folder_stat["bytes"] += size
                summary["copied_files"] += 1
                summary["copied_bytes"] += size
            except Exception as e:
                msg = f"{rel}: {e}"
                _add_log(job, "فشل " + msg)
                if len(summary["errors"]) < 20:
                    summary["errors"].append(msg)
                with _jobs_lock:
                    job["done_files"] += 1
                    job["failed_files"] += 1
                folder_stat["failed"] += 1
                summary["failed_files"] += 1
        summary["skipped_files"] += folder_stat["skipped"]
        summary["folders"].append(folder_stat)


def _collect_files(stage: Path) -> list[tuple[Path, str]]:
    files = []
    for f in sorted(stage.rglob("*")):
        if f.is_file():
            rel = f.relative_to(stage).as_posix()
            if ".." in rel.split("/"):
                continue
            files.append((f, rel))
    return files


def _worker(job: dict[str, Any]):
    adb = adb_path()
    tmp = Path(tempfile.mkdtemp(prefix="autorepair-transfer-"))
    summary = {"folders": [], "copied_files": 0, "copied_bytes": 0,
               "skipped_files": 0, "failed_files": 0, "errors": [],
               "target_type": job["target_type"], "target_path": job["target_path"]}
    _set(job, state="running")
    try:
        if not adb:
            raise RuntimeError("ADB غير مثبت أو غير موجود في PATH.")

        # 1) Pull selected folders to a local staging area (read-only on source).
        staged: list[tuple[str, Path, str]] = []  # (root name, local stage dir, remote root)
        for remote_root in job["folders"]:
            if job["cancel"]:
                break
            name = posixpath.basename(remote_root)
            stage = tmp / name
            _set(job, current="سحب " + name + " من الهاتف المصدر…")
            _add_log(job, f"سحب {remote_root} من المصدر")
            p = _adb(job["source"], "pull", remote_root, str(stage), timeout=1800)
            if p.returncode != 0:
                msg = (p.stderr or p.stdout or "").strip()[-300:]
                _add_log(job, f"تعذر سحب {name}: {msg}")
                continue
            files = _collect_files(stage)
            staged.append((name, stage, remote_root))
            with _jobs_lock:
                job["total_files"] += len(files)
                job["bytes_total"] += sum(f.stat().st_size for f, _ in files)
            _add_log(job, f"تم سحب {name}: {len(files)} ملف")

        # 2) Local destinations: copy staged files to the computer or USB drive.
        if job["target_type"] != "phone":
            _copy_to_local(job, staged, summary)
            if job["cancel"]:
                _set(job, state="cancelled", current="", finished_at=time.time(), summary=summary)
                _add_log(job, "أُوقف النقل بناءً على طلب المستخدم.")
            else:
                _set(job, state="done", current="", finished_at=time.time(), summary=summary)
                _add_log(job, "اكتمل النقل.")
            db.log("transfer", f"{job['source']} -> {job['target_path']}", {
                "source": job["source"], "target_type": job["target_type"],
                "target_path": job["target_path"], "folders": job["folders"],
                "state": job["state"], "summary": summary,
            })
            return

        # 3) Push staged files one by one so progress is visible.
        known_dirs: set[str] = set()
        for name, stage, remote_root in staged:
            if job["cancel"]:
                break
            files = _collect_files(stage)
            base = (f"{SEPARATE_BASE}/{name}" if job["mode"] == "separate"
                    else posixpath.dirname(remote_root) + "/" + name)
            folder_stat = {"name": name, "files": 0, "bytes": 0, "skipped": 0, "failed": 0}
            _set(job, current="نسخ " + name + " إلى الهاتف الهدف…")
            for local_file, rel in files:
                if job["cancel"]:
                    break
                try:
                    size = local_file.stat().st_size
                    remote_dir = posixpath.join(base, posixpath.dirname(rel)) if posixpath.dirname(rel) else base
                    if remote_dir not in known_dirs:
                        _shell(job["destination"], "mkdir -p " + shlex.quote(remote_dir), timeout=30)
                        known_dirs.add(remote_dir)
                    remote_path = posixpath.join(base, rel)
                    if not job["overwrite"]:
                        exists = _shell(job["destination"],
                                        f"[ -e {shlex.quote(remote_path)} ] && echo 1 || echo 0",
                                        timeout=30) == "1"
                        if exists:
                            with _jobs_lock:
                                job["done_files"] += 1
                                job["bytes_done"] += size
                                job["skipped_files"] += 1
                            folder_stat["skipped"] += 1
                            folder_stat["files"] += 1
                            continue
                    _set(job, current=rel)
                    p = _adb(job["destination"], "push", str(local_file), remote_path, timeout=600)
                    if p.returncode != 0:
                        raise RuntimeError((p.stderr or p.stdout or "").strip()[-200:])
                    with _jobs_lock:
                        job["done_files"] += 1
                        job["bytes_done"] += size
                    folder_stat["files"] += 1
                    folder_stat["bytes"] += size
                    summary["copied_files"] += 1
                    summary["copied_bytes"] += size
                except Exception as e:
                    msg = f"{rel}: {e}"
                    _add_log(job, "فشل " + msg)
                    if len(summary["errors"]) < 20:
                        summary["errors"].append(msg)
                    with _jobs_lock:
                        job["done_files"] += 1
                        job["failed_files"] += 1
                    folder_stat["failed"] += 1
                    summary["failed_files"] += 1
            summary["skipped_files"] += folder_stat["skipped"]
            summary["folders"].append(folder_stat)

        if job["cancel"]:
            _set(job, state="cancelled", current="", finished_at=time.time(), summary=summary)
            _add_log(job, "أُوقف النقل بناءً على طلب المستخدم.")
        else:
            _set(job, state="done", current="", finished_at=time.time(), summary=summary)
            _add_log(job, "اكتمل النقل.")
        db.log("transfer", f"{job['source']} -> {_target_display(job)}", {
            "source": job["source"], "destination": job["destination"],
            "target_type": job["target_type"], "target_path": job["target_path"],
            "folders": job["folders"], "mode": job["mode"],
            "state": job["state"], "summary": summary,
        })
    except Exception as e:
        _set(job, state="error", error=str(e), current="", finished_at=time.time(),
             summary=summary)
        _add_log(job, "خطأ: " + str(e))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
