from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import HTMLResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from threading import Lock
from pathlib import Path
from dotenv import load_dotenv
from .adapters import android, ios
from . import db, ai, transfer, services
from .actions import execute
from .policy import ACTIONS

load_dotenv()
app = FastAPI(title="AutoRepair AI", version="1.3.0")
_operation_lock = Lock()
STATIC = Path(__file__).parent / "static"
app.mount("/static", StaticFiles(directory=STATIC), name="static")


class DiagnoseRequest(BaseModel):
    serial: str | None = None


class AnalyzeRequest(BaseModel):
    report: dict | None = None


class ActionRequest(BaseModel):
    action_id: str
    serial: str | None = None
    approved: bool = False


class TransferRequest(BaseModel):
    source: str
    destination: str = ""
    folders: list[str]
    mode: str = "separate"
    overwrite: bool = False
    approved: bool = False
    target_type: str = "phone"
    target_path: str = ""


class ServiceTestRequest(BaseModel):
    serial: str
    test: str = "full"


class CustomerReportRequest(BaseModel):
    serial: str
    diagnosis: dict
    service_report_id: str | None = None


@app.get("/", response_class=HTMLResponse)
def home():
    return (STATIC / "index.html").read_text(encoding="utf-8")


@app.get("/api/status")
def status():
    adb = android.adb_path()
    return {
        "version": app.version,
        "adb": {"available": bool(adb), "path": adb},
        "ios": {"available": bool(ios.shutil.which("pymobiledevice3"))},
        "ai": ai.provider_status(),
        "ai_provider": ai.provider_status().get("provider", "none"),
        "busy": _operation_lock.locked(),
    }


@app.get("/api/devices")
def get_devices():
    adb = android.adb_path()
    if not adb:
        db.log("device_discovery", None, {"adb_missing": True})
        return {"android": [], "count": 0, "all": [], "adb_available": False,
                "single_device_mode": True,
                "message": "ADB غير مثبت أو غير موجود في PATH. ثبّت Android Platform Tools ثم أعد الفحص."}
    try:
        all_devices = android.devices_all()
    except Exception as e:
        raise HTTPException(500, str(e))
    ready = [{"id": d["id"], "details": d["details"]}
             for d in all_devices if d["state"] == "device"]
    db.log("device_discovery", None, {"devices": ready, "all": all_devices})
    result = {"android": ready, "count": len(ready), "all": all_devices,
              "adb_available": True, "single_device_mode": True}
    if not ready:
        blocked = [d for d in all_devices if d["state"] != "device"]
        if blocked:
            states = sorted({d["state"] for d in blocked})
            hint = ("الهاتف متصل لكن غير مصرح به. اقبل نافذة USB debugging على الهاتف."
                    if "unauthorized" in states else
                    "الهاتف غير جاهز عبر ADB. أعد توصيل الكابل أو أعد تشغيل USB debugging.")
            result["message"] = hint
        else:
            result["message"] = "لم يتم العثور على هاتف. وصّل كابلاً جيداً وفعّل USB debugging."
    return result


@app.get("/api/ios")
def get_ios():
    result = ios.diagnose()
    db.log("ios_probe", None, result)
    return result


def _resolve_android_serial(requested: str | None) -> str:
    connected = android.devices()
    if requested:
        if requested not in {d["id"] for d in connected}:
            raise ValueError("الهاتف المحدد غير متصل أو غير جاهز عبر ADB؛ أعد فحص الأجهزة.")
        return requested
    if len(connected) == 1:
        return connected[0]["id"]
    if not connected:
        raise ValueError("لم يتم العثور على هاتف Android جاهز عبر ADB.")
    raise ValueError("تم العثور على عدة هواتف؛ اختر معرّف الهاتف المطلوب صراحةً.")


@app.post("/api/diagnose")
def do_diagnose(req: DiagnoseRequest):
    if not _operation_lock.acquire(blocking=False):
        raise HTTPException(409, "هناك عملية صيانة أخرى قيد التنفيذ؛ انتظر حتى تنتهي.")
    try:
        serial = _resolve_android_serial(req.serial)
        report = android.diagnose(serial)
        db.log("diagnosis", serial, report)
        return report
    except Exception as e:
        raise HTTPException(400, str(e))
    finally:
        _operation_lock.release()


@app.get("/api/frp")
def frp_check(serial: str = Query(..., min_length=1)):
    try:
        result = android.frp_status(serial)
    except Exception as e:
        raise HTTPException(400, str(e))
    db.log("frp_check", serial, result)
    return result


@app.post("/api/analyze")
async def do_analyze(req: AnalyzeRequest):
    if not req.report:
        raise HTTPException(400, "لا يوجد تقرير لتحليله")
    result = await ai.analyze(req.report)
    db.log("ai_analysis", req.report.get("serial"), result)
    return result


@app.post("/api/action")
def do_action(req: ActionRequest):
    if not _operation_lock.acquire(blocking=False):
        raise HTTPException(409, "هناك عملية صيانة أخرى قيد التنفيذ؛ انتظر حتى تنتهي.")
    try:
        serial = _resolve_android_serial(req.serial)
        result = execute(req.action_id, serial, req.approved)
        db.log("action", serial, result)
        return result
    except Exception as e:
        raise HTTPException(400, str(e))
    finally:
        _operation_lock.release()


@app.get("/api/transfer/targets")
def transfer_targets():
    return transfer.list_targets()


@app.get("/api/transfer/folders")
def transfer_folders(serial: str = Query(..., min_length=1)):
    try:
        return transfer.list_folders(serial)
    except Exception as e:
        raise HTTPException(400, str(e))


@app.post("/api/transfer/start")
def transfer_start(req: TransferRequest):
    try:
        return transfer.start_job(req.source, req.destination, req.folders,
                                  req.mode, req.overwrite, req.approved,
                                  req.target_type, req.target_path)
    except Exception as e:
        raise HTTPException(400, str(e))


@app.get("/api/transfer/status/{job_id}")
def transfer_status(job_id: str):
    job = transfer.get_job(job_id)
    if not job:
        raise HTTPException(404, "مهمة النقل غير موجودة")
    return job


@app.post("/api/transfer/cancel/{job_id}")
def transfer_cancel(job_id: str):
    try:
        return transfer.cancel_job(job_id)
    except Exception as e:
        raise HTTPException(400, str(e))


@app.get("/api/services")
def get_services():
    return services.list_catalog()


@app.post("/api/service/test")
def service_test(req: ServiceTestRequest):
    if not _operation_lock.acquire(blocking=False):
        raise HTTPException(409, "هناك عملية صيانة أخرى قيد التنفيذ؛ انتظر حتى تنتهي.")
    try:
        result = services.run_test(req.serial, req.test)
        db.log("service_test", req.serial, {"test": req.test, "status": result.get("status")})
        return result
    except Exception as e:
        raise HTTPException(400, str(e))
    finally:
        _operation_lock.release()


@app.get("/api/service/report/{report_id}", response_class=HTMLResponse)
def service_report(report_id: str):
    try:
        return services.report_html(report_id)
    except Exception as e:
        raise HTTPException(404, str(e))


@app.post("/api/customer/report")
def customer_report(req: CustomerReportRequest):
    try:
        service = None
        if req.service_report_id:
            service = services.get_report(req.service_report_id)
            if not service:
                raise ValueError("نتيجة فحص خدمة الصيانة غير موجودة أو انتهت صلاحيتها؛ أعد تنفيذ الفحص.")
        created = services.build_customer_report(req.serial, req.diagnosis, service)
        db.log("customer_report", req.serial, {"report_id": created["report_id"],
                                               "has_service": created["has_service"],
                                               "service_test": (service or {}).get("test")})
        return created
    except Exception as e:
        raise HTTPException(400, str(e))


@app.get("/api/customer/report/{report_id}", response_class=HTMLResponse)
def customer_report_view(report_id: str):
    try:
        return services.customer_report_html(report_id)
    except Exception as e:
        raise HTTPException(404, str(e))


@app.get("/api/stats")
def app_stats():
    return db.stats()


@app.get("/api/history/query")
def history_query(q: str = "", event_type: str = "", status: str = "",
                  date_from: str = "", date_to: str = "",
                  limit: int = Query(25, ge=1, le=100),
                  offset: int = Query(0, ge=0)):
    return db.query_history(q, event_type, status, date_from, date_to, limit, offset)


@app.get("/api/history/export")
def history_export(q: str = "", event_type: str = "", status: str = "",
                   date_from: str = "", date_to: str = "",
                   limit: int = Query(2000, ge=1, le=10000)):
    csv = db.export_history_csv(q, event_type, status, date_from, date_to, limit)
    return Response(content=csv, media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": 'attachment; filename="autorepair-history.csv"'})


@app.get("/api/device/info")
def device_info(serial: str = Query(..., min_length=1)):
    try:
        result = android.device_info(serial)
    except Exception as e:
        raise HTTPException(400, str(e))
    return result


@app.get("/api/history")
def history(limit: int = Query(30, ge=1, le=200), event_type: str | None = None):
    return db.recent(limit=limit, event_type=event_type)


@app.get("/api/safety")
def safety():
    return {"policy": "allowlist-only", "actions": [{"id": k, "risk": v.risk.value,
            "requires_approval": v.requires_approval, "description": v.description}
            for k, v in ACTIONS.items()],
            "destructive_actions_enabled": False}
