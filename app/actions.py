import subprocess, shutil
from .adapters.android import devices
from .policy import ACTIONS, approval_required

def execute(action_id: str, serial: str, approved: bool = False) -> dict:
    if action_id not in ACTIONS:
        raise ValueError("الإجراء غير موجود في قائمة السماح")
    if approval_required(action_id) and not approved:
        return {"status":"approval_required","action":action_id,
                "message":"يتطلب هذا الإجراء موافقة فني/مالك الجهاز."}
    if action_id == "android_reboot":
        adb = shutil.which("adb")
        if not adb or serial not in {d["id"] for d in devices()}:
            raise ValueError("الجهاز غير متصل")
        subprocess.run([adb, "-s", serial, "reboot"], check=True, timeout=15, shell=False)
        return {"status":"submitted","action":action_id,
                "message":"أُرسل أمر إعادة التشغيل. انتظر عودة الجهاز ثم أعد الفحص."}
    raise ValueError("لا يوجد منفذ تنفيذ لهذا الإجراء")
