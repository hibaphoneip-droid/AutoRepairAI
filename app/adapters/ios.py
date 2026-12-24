import json
import shutil
import subprocess
from typing import Any


def diagnose() -> dict[str, Any]:
    exe = shutil.which("pymobiledevice3")
    if not exe:
        return {"platform": "iOS", "available": False,
                "devices": [],
                "message": "pymobiledevice3 غير مثبت أو غير موجود في PATH. ثبّته ثم راجع pymobiledevice3 --help."}
    # Discover supported CLI without assuming a version-specific subcommand.
    try:
        p = subprocess.run([exe, "--help"], capture_output=True, text=True,
                           timeout=12, shell=False, encoding="utf-8", errors="replace")
        help_text = (p.stdout + "\n" + p.stderr)[:5000]
    except subprocess.TimeoutExpired:
        help_text = ""
    except Exception as e:
        return {"platform": "iOS", "available": False, "devices": [],
                "message": f"تعذر تشغيل pymobiledevice3: {e}"}
    found: list[dict[str, Any]] = []
    try:
        p2 = subprocess.run([exe, "usbmux", "list"], capture_output=True, text=True,
                            timeout=12, shell=False, encoding="utf-8", errors="replace")
        data = json.loads(p2.stdout or "[]")
        for item in data:
            found.append({
                "id": str(item.get("SerialNumber") or item.get("Identifier") or "iPhone"),
                "name": item.get("DeviceName") or "iPhone",
                "connection": item.get("ConnectionType", "USB"),
            })
    except Exception:
        pass
    if found:
        message = f"تم العثور على {len(found)} جهاز iPhone متصل."
    else:
        message = "تم العثور على pymobiledevice3. لم يظهر أي iPhone متصل الآن."
    return {"platform": "iOS", "available": True, "devices": found,
            "message": message,
            "cli_help_excerpt": help_text,
            "next_steps": ["افتح قفل iPhone واضغط Trust لهذا الكمبيوتر.",
                           "تأكد من تثبيت Apple Devices أو iTunes.",
                           "راجع أوامر الإصدار المثبت عبر: pymobiledevice3 --help"],
            "read_only": True}
