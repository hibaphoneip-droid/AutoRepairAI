import re
import shutil
import subprocess
from typing import Any


def _run(args: list[str], timeout: int = 20) -> str:
    p = subprocess.run(args, capture_output=True, text=True, timeout=timeout,
                       encoding="utf-8", errors="replace", shell=False)
    if p.returncode != 0:
        raise RuntimeError((p.stderr or p.stdout or f"exit={p.returncode}")[-1500:])
    return p.stdout.strip()


def adb_path() -> str | None:
    return shutil.which("adb")


def devices_all() -> list[dict[str, str]]:
    """All devices known to ADB, including unauthorized/offline states."""
    adb = adb_path()
    if not adb:
        return []
    out = _run([adb, "devices", "-l"])
    found = []
    for line in out.splitlines()[1:]:
        parts = line.split()
        if len(parts) >= 2:
            found.append({"id": parts[0], "state": parts[1],
                          "details": " ".join(parts[2:])})
    return found


def devices() -> list[dict[str, str]]:
    """Only devices that are ready for commands (state == device)."""
    return [{"id": d["id"], "details": d["details"]}
            for d in devices_all() if d["state"] == "device"]


def summarize_battery(text: str) -> dict[str, Any]:
    info: dict[str, Any] = {}
    m = re.search(r"^\s*level:\s*(\d+)", text, re.M)
    if m:
        info["level_percent"] = int(m.group(1))
    m = re.search(r"^\s*temperature:\s*(\d+)", text, re.M)
    if m:
        info["temperature_c"] = round(int(m.group(1)) / 10, 1)
    m = re.search(r"^\s*voltage:\s*(\d+)", text, re.M)
    if m:
        info["voltage_mv"] = int(m.group(1))
    status_map = {"1": "غير معروف", "2": "جاري الشحن", "3": "غير مشحون",
                  "4": "مفصول", "5": "ممتلئ"}
    m = re.search(r"^\s*status:\s*(\d+)", text, re.M)
    if m:
        info["status"] = status_map.get(m.group(1), m.group(1))
    health_map = {"1": "غير معروف", "2": "جيد", "3": "يتجاوز الحرارة",
                  "4": "تالف", "5": "يتجاوز الجهد", "6": "خطأ غير محدد", "7": "بارد"}
    m = re.search(r"^\s*health:\s*(\d+)", text, re.M)
    if m:
        info["health"] = health_map.get(m.group(1), m.group(1))
    return info


def summarize_storage(text: str) -> dict[str, Any]:
    info: dict[str, Any] = {}
    for line in text.splitlines():
        parts = line.split()
        if len(parts) >= 5 and parts[-1].startswith("/data"):
            try:
                info["size"] = parts[1]
                info["used"] = parts[2]
                info["available"] = parts[3]
                info["used_percent"] = int(parts[4].rstrip("%"))
            except (ValueError, IndexError):
                pass
            break
    return info


def summarize_logcat(text: str) -> dict[str, Any]:
    lines = [l for l in text.splitlines() if l.strip()]
    errors, warnings, tags = 0, 0, {}
    pattern = re.compile(r"^[^ ]+\s+[^ ]+\s+([EW])\s+([^(:]+)")
    for line in lines:
        m = pattern.match(line)
        if not m:
            continue
        if m.group(1) == "E":
            errors += 1
        else:
            warnings += 1
        tag = m.group(2).strip()
        tags[tag] = tags.get(tag, 0) + 1
    top = sorted(tags.items(), key=lambda kv: kv[1], reverse=True)[:8]
    return {"lines": len(lines), "errors": errors, "warnings": warnings,
            "top_tags": [{"tag": t, "count": c} for t, c in top]}


def _mask_account(name: str) -> str:
    name = (name or "").strip()
    if "@" in name:
        user, domain = name.split("@", 1)
        return (user[:1] + "***@" + domain) if user else "***@" + domain
    return (name[:1] + "***") if name else ""


def frp_status(serial: str) -> dict[str, Any]:
    """Read-only FRP indicators. Never changes settings or bypasses anything."""
    adb = adb_path()
    if not adb or serial not in {d["id"] for d in devices()}:
        raise ValueError("الجهاز غير متصل أو غير مصرح به عبر ADB")

    def shell(*args: str) -> str:
        return _run([adb, "-s", serial, "shell", *args], timeout=20)

    def safe(*args: str) -> str | None:
        try:
            return shell(*args)
        except Exception:
            return None

    frp_pst = safe("getprop", "ro.frp.pst")
    provisioned_raw = safe("settings", "get", "global", "device_provisioned")
    setup_raw = safe("settings", "get", "secure", "user_setup_complete")
    account_dump = safe("dumpsys", "account") or ""
    packages = safe("pm", "list", "packages", "com.google.android.gms") or ""

    accounts = []
    for m in re.finditer(r"Account \{name=([^,]+), type=([^}]+)\}", account_dump):
        accounts.append({"name": _mask_account(m.group(1)), "type": m.group(2).strip()})
    google_accounts = [a for a in accounts if "google" in a["type"].lower()]
    gms_installed = "com.google.android.gms" in packages
    provisioned = None if provisioned_raw is None else provisioned_raw.strip() == "1"
    setup_complete = None if setup_raw is None else setup_raw.strip() == "1"
    in_setup = (provisioned is False) or (setup_complete is False)

    indicators = [
        {"label": "قسم FRP في الجهاز", "value": frp_pst if frp_pst else "غير ظاهر"},
        {"label": "إعداد الجهاز مكتمل",
         "value": "غير معروف" if provisioned is None else ("نعم" if provisioned else "لا")},
        {"label": "إعداد المستخدم مكتمل",
         "value": "غير معروف" if setup_complete is None else ("نعم" if setup_complete else "لا")},
        {"label": "خدمات Google", "value": "مثبتة" if gms_installed else "غير مثبتة"},
        {"label": "حسابات Google على الجهاز",
         "value": "، ".join(a["name"] for a in google_accounts) if google_accounts else "لا يوجد"},
    ]

    if in_setup:
        state = "setup_wizard"
        summary = ("الجهاز في شاشة الإعداد الأولية. إذا كان هناك حساب Google مسجل سابقاً "
                   "فقد يطلب النظام التحقق منه (قفل إعادة الضبط). هذا الفحص لا يستطيع تأكيد القفل.")
    else:
        state = "provisioned"
        summary = ("الجهاز مكتمل الإعداد ويمكن القراءة منه عبر ADB. هذا لا يعني بالضرورة أن قفل "
                   "إعادة الضبط غير موجود؛ ADB لا يقرأ حالة القفل مباشرة بدون صلاحيات النظام.")

    guidance = [
        "إن ظهرت شاشة قفل إعادة الضبط، أدخل حساب Google نفسه الذي كان مسجلاً على الجهاز قبل إعادة الضبط.",
        "إذا نسي المالك حسابه، استعد الحساب من صفحة Google الرسمية: https://accounts.google.com/signin/recovery ثم أدخل البيانات.",
        "إذا تعذر ذلك، اتجه إلى مركز خدمة معتمد مع إثبات ملكية الجهاز (فاتورة الشراء أو بطاقة الضمان).",
        "لا تشارك رمز استرجاع الحساب أو كلمة المرور مع أي طرف آخر.",
        "هذا الفحص للقراءة فقط ولا يتجاوز القفل أو يغيّر أي إعداد على الجهاز.",
    ]
    return {"platform": "Android", "serial": serial, "read_only": True,
            "state": state, "summary": summary, "frp_partition": frp_pst or None,
            "provisioned": provisioned, "setup_complete": setup_complete,
            "in_setup_wizard": in_setup, "gms_installed": gms_installed,
            "google_accounts": google_accounts, "indicators": indicators,
            "guidance": guidance}


def device_info(serial: str) -> dict[str, Any]:
    """Compact read-only device profile for the device management view."""
    serial = (serial or "").strip()
    entry = next((d for d in devices_all() if d["id"] == serial), None)
    if not entry:
        raise ValueError("الجهاز غير متصل")
    details = entry.get("details") or ""
    model_m = re.search(r"model:(\S+)", details)
    product_m = re.search(r"product:(\S+)", details)
    connection = "USB"
    if serial.startswith("emulator"):
        connection = "محاكي"
    elif ":" in serial:
        connection = "شبكة (Wi-Fi/ADB)"
    info: dict[str, Any] = {
        "serial": serial, "state": entry["state"], "authorized": entry["state"] == "device",
        "connection": connection, "manufacturer": "",
        "model": model_m.group(1).replace("_", " ") if model_m else "",
        "product": product_m.group(1) if product_m else "",
        "android_version": "", "sdk": "", "device": "",
        "battery": {}, "storage": {}, "read_only": True,
    }
    if entry["state"] != "device":
        return info
    adb = adb_path()
    if not adb:
        return info

    def safe(*args: str) -> str | None:
        try:
            return _run([adb, "-s", serial, "shell", *args], timeout=20)
        except Exception:
            return None

    info["manufacturer"] = safe("getprop", "ro.product.manufacturer") or info["manufacturer"]
    info["model"] = safe("getprop", "ro.product.model") or info["model"]
    info["android_version"] = safe("getprop", "ro.build.version.release") or ""
    info["sdk"] = safe("getprop", "ro.build.version.sdk") or ""
    info["device"] = safe("getprop", "ro.product.device") or ""
    battery = safe("dumpsys", "battery")
    if battery:
        info["battery"] = summarize_battery(battery)
    storage = safe("df", "-h", "/data")
    if storage:
        info["storage"] = summarize_storage(storage)
    return info


def diagnose(serial: str) -> dict[str, Any]:
    # serial comes only from the connected-device list, never from free-form shell input.
    adb = adb_path()
    if not adb or serial not in {d["id"] for d in devices()}:
        raise ValueError("الجهاز غير متصل أو غير مصرح به عبر ADB")

    def shell(*args: str) -> str:
        return _run([adb, "-s", serial, "shell", *args], timeout=25)

    props = {}
    for key in ("ro.product.manufacturer", "ro.product.model", "ro.build.version.release",
                "ro.build.version.sdk", "ro.build.fingerprint"):
        try:
            props[key] = shell("getprop", key)[:300]
        except Exception:
            props[key] = "غير متاح"
    try:
        battery = shell("dumpsys", "battery")[:3000]
    except Exception as e:
        battery = f"تعذر القراءة: {e}"
    try:
        storage = shell("df", "-h", "/data")[:1500]
    except Exception as e:
        storage = f"تعذر القراءة: {e}"
    try:
        packages = shell("pm", "list", "packages", "-3")[:5000]
    except Exception as e:
        packages = f"تعذر القراءة: {e}"
    try:
        logs = shell("logcat", "-d", "-t", "250")[-12000:]
    except Exception as e:
        logs = f"تعذر قراءة السجل: {e}"
    package_list = [p.split(":")[-1] for p in packages.splitlines() if p.startswith("package:")]
    return {
        "platform": "Android", "serial": serial, "properties": props,
        "battery": battery, "storage": storage,
        "third_party_packages": packages, "logcat_sample": logs, "read_only": True,
        "summary": {
            "battery": summarize_battery(battery),
            "storage": summarize_storage(storage),
            "packages": {"count": len(package_list),
                         "names": package_list[:50],
                         "error": packages.startswith("تعذر")},
            "logcat": summarize_logcat(logs),
        },
    }
