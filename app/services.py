import html
import os
import re
import subprocess
import uuid
from datetime import datetime
from typing import Any, Callable

from .adapters.android import adb_path, devices, summarize_battery

SERVICE_CATALOG = [
    {"id": "full", "name": "فحص العتاد الشامل",
     "description": "يجمع فحوصات الشاشة والشحن والحساسات والكاميرا والصوت والشبكة والبصمة في نتيجة واحدة."},
    {"id": "screen", "name": "فحص الشاشة واللمس",
     "description": "الدقة، الكثافة، معدل التحديث، وحالة الشاشة."},
    {"id": "charging", "name": "فحص البطارية والشحن",
     "description": "المستوى، الحرارة، الجهد، الصحة، ومصدر الشحن."},
    {"id": "sensors", "name": "فحص الحساسات",
     "description": "قائمة الحساسات المتوفرة في الجهاز."},
    {"id": "camera", "name": "فحص الكاميرا",
     "description": "عدد الكاميرات ودعم الفلاش والكاميرا الأمامية والتركيز التلقائي."},
    {"id": "audio", "name": "فحص الصوت والسماعة",
     "description": "مخرج الصوت، الميكروفون، ومستوى صوت الوسائط."},
    {"id": "network", "name": "فحص الشبكة والاتصال",
     "description": "Wi-Fi، البلوتوث، الشريحة، المشغّل، ووضع الطيران."},
    {"id": "fingerprint", "name": "فحص مستشعر البصمة",
     "description": "هل الجهاز يدعم مستشعر البصمة."},
]


def _runner(serial: str) -> Callable[..., str | None]:
    adb = adb_path()
    if not adb or serial not in {d["id"] for d in devices()}:
        raise ValueError("الجهاز غير متصل أو غير مصرح به عبر ADB")

    def safe(*args: str, timeout: int = 20) -> str | None:
        try:
            p = subprocess.run([adb, "-s", serial, "shell", *args], capture_output=True,
                               text=True, timeout=timeout, encoding="utf-8",
                               errors="replace", shell=False)
            if p.returncode != 0:
                return None
            return (p.stdout or "").strip()
        except Exception:
            return None

    return safe


def _field(label: str, value: str) -> dict[str, str]:
    return {"label": label, "value": value}


def _result(name: str, status: str, summary: str, fields: list[dict[str, str]]) -> dict[str, Any]:
    return {"name": name, "status": status, "summary": summary, "fields": fields}


def _test_screen(safe) -> dict[str, Any]:
    size = safe("wm", "size") or ""
    density = safe("wm", "density") or ""
    display = safe("dumpsys", "display") or ""
    power = safe("dumpsys", "power") or ""
    fields = []
    m = re.search(r"Physical size:\s*(\d+x\d+)", size)
    fields.append(_field("دقة الشاشة", m.group(1) if m else "غير متاحة"))
    ov = re.search(r"Override size:\s*(\d+x\d+)", size)
    if ov:
        fields.append(_field("الدقة المعدلة", ov.group(1)))
    m = re.search(r"Physical density:\s*(\d+)", density)
    fields.append(_field("كثافة الشاشة", f"{m.group(1)} dpi" if m else "غير متاحة"))
    m = re.search(r"(?:renderFrameRate|refreshRate)[=:\s]+(\d+(?:\.\d+)?)", display)
    rate = f"{round(float(m.group(1)), 1):g} Hz" if m else "غير متاح"
    fields.append(_field("معدل التحديث", rate))
    wake_map = {"Awake": "تعمل", "Asleep": "نائمة", "Dozing": "خافتة"}
    m = re.search(r"mWakefulness=(\w+)", power)
    fields.append(_field("حالة الشاشة", wake_map.get(m.group(1), m.group(1)) if m else "غير معروفة"))
    fields.append(_field("اختبار اللمس", "يدوي على الجهاز"))
    known = bool(re.search(r"\d+x\d+", size))
    return _result(
        "فحص الشاشة واللمس",
        "ok" if known else "unknown",
        "قراءة معلومات الشاشة متاحة. اختبر اللمس يدوياً بسحب الإصبع على كامل الشاشة."
        if known else "تعذرت قراءة معلومات الشاشة عبر ADB.",
        fields)


def _test_charging(safe) -> dict[str, Any]:
    text = safe("dumpsys", "battery") or ""
    b = summarize_battery(text)
    sources = []
    for key, label in (("AC powered", "الشاحن (AC)"), ("USB powered", "USB"),
                       ("Wireless powered", "شحن لاسلكي")):
        if re.search(rf"{key}:\s*true", text):
            sources.append(label)
    fields = []
    level = b.get("level_percent")
    fields.append(_field("مستوى البطارية", f"{level}%" if level is not None else "غير متاح"))
    fields.append(_field("حالة الشحن", b.get("status", "غير معروفة")))
    fields.append(_field("صحة البطارية", b.get("health", "غير معروفة")))
    temp = b.get("temperature_c")
    fields.append(_field("الحرارة", f"{temp}°م" if temp is not None else "غير متاحة"))
    volt = b.get("voltage_mv")
    fields.append(_field("الجهد", f"{volt} mV" if volt is not None else "غير متاح"))
    fields.append(_field("مصدر الطاقة", "، ".join(sources) if sources else "البطارية فقط"))
    cur_val = None
    m = re.search(r"^\s*current now:\s*(-?\d+)", text, re.M)
    if m:
        cur_val = int(m.group(1))
    else:
        cur = safe("cat", "/sys/class/power_supply/battery/current_now")
        if cur and re.fullmatch(r"-?\d+", cur):
            cur_val = int(cur)
    if cur_val is not None:
        # Most devices report current_now in microamps; some (e.g. Samsung) report milliamps.
        ma = abs(cur_val) if abs(cur_val) < 20000 else abs(cur_val) / 1000
        label = "تيار الشحن" if b.get("status") == "جاري الشحن" else "تيار البطارية"
        fields.append(_field(label, f"{ma:.0f} mA"))
    warn = (b.get("health") not in (None, "جيد", "غير معروف")) or (temp is not None and temp >= 40)
    if warn:
        return _result("فحص البطارية والشحن", "warn",
                       "توجد قراءة في البطارية تحتاج مراجعة.", fields)
    return _result(
        "فحص البطارية والشحن",
        "ok" if level is not None else "unknown",
        "قراءة البطارية والشحن متاحة." if level is not None else "تعذرت قراءة حالة البطارية عبر ADB.",
        fields)


def _test_sensors(safe) -> dict[str, Any]:
    text = safe("dumpsys", "sensorservice") or ""
    names: list[str] = []
    for line in text.splitlines():
        m = re.match(r"^\s*(?:\d+\s+)?0x[0-9a-fA-F]+\)\s*(.+)$", line)
        if not m:
            continue
        tm = re.search(r"type:\s*android\.sensor\.([a-z0-9_]+)", m.group(1))
        if tm:
            name = tm.group(1)
        else:
            name = re.sub(r"\s+(Non-wakeup|Wakeup)\s*$", "",
                          m.group(1).split("|", 1)[0]).strip()
        if name and name not in names:
            names.append(name)
    features = safe("pm", "list", "features") or ""
    sensor_features = sorted({line.strip().split(".sensor.", 1)[1] for line in features.splitlines()
                              if line.strip().startswith("feature:android.hardware.sensor.")
                              and ".sensor." in line})
    if not names:
        names = sensor_features
    fields = [
        _field("عدد الحساسات", str(len(names)) if names else "غير معروف"),
        _field("الحساسات", ("، ".join(names[:14]) + ("…" if len(names) > 14 else ""))
               if names else "لم تُقرأ القائمة"),
        _field("اختبار الحساسات", "يدوي على الجهاز"),
    ]
    return _result(
        "فحص الحساسات",
        "ok" if names else "unknown",
        "تمت قراءة قائمة الحساسات." if names else "لم تُعرض قائمة الحساسات عبر ADB على هذا الجهاز.",
        fields)


def _test_camera(safe) -> dict[str, Any]:
    cam = safe("dumpsys", "media.camera") or ""
    features = safe("pm", "list", "features") or ""
    m = re.search(r"Number of camera devices:\s*(\d+)", cam)
    count = int(m.group(1)) if m else None
    labels = {"camera": "كاميرا أساسية", "front": "كاميرا أمامية", "flash": "فلاش",
              "autofocus": "تركيز تلقائي"}
    feats: list[str] = []
    for line in features.splitlines():
        line = line.strip()
        if not line.startswith("feature:android.hardware.camera"):
            continue
        key = line.split(".")[-1]
        label = labels.get(key)
        if label and label not in feats:
            feats.append(label)
    fields = [
        _field("عدد الكاميرات", str(count) if count is not None else "غير معروف"),
        _field("المزايا", "، ".join(feats) if feats else "لم تُقرأ"),
        _field("اختبار التصوير", "يدوي على الجهاز"),
    ]
    known = count is not None or bool(feats)
    return _result(
        "فحص الكاميرا",
        "ok" if known else "unknown",
        "قراءة معلومات الكاميرا متاحة. افتح تطبيق الكاميرا وجرّب الصورة والفيديو يدوياً."
        if known else "تعذرت قراءة معلومات الكاميرا عبر ADB.",
        fields)


def _test_audio(safe) -> dict[str, Any]:
    features = safe("pm", "list", "features") or ""
    out = "android.hardware.audio.output" in features
    mic = "android.hardware.microphone" in features
    vol_raw = safe("cmd", "media_session", "volume", "--stream", "3", "--get") or ""
    m = (re.search(r"volume:\s*(\d+)/(\d+)", vol_raw)
         or re.search(r"volume is (\d+) in range \[0\.\.(\d+)\]", vol_raw))
    fields = [
        _field("مخرج الصوت", "مدعوم" if out else "غير ظاهر"),
        _field("الميكروفون", "مدعوم" if mic else "غير ظاهر"),
        _field("مستوى صوت الوسائط", f"{m.group(1)} من {m.group(2)}" if m else "غير متاح"),
        _field("اختبار السماعة والميكروفون", "يدوي على الجهاز"),
    ]
    if features and out and mic:
        status, summary = "ok", "دعم الصوت والميكروفون ظاهر. جرّب مكالمة أو تسجيل صوت للتحقق."
    elif features:
        status, summary = "warn", "لم يظهر دعم كامل لمخرج الصوت أو الميكروفون في خصائص النظام."
    else:
        status, summary = "unknown", "تعذرت قراءة خصائص النظام عبر ADB."
    return _result("فحص الصوت والسماعة", status, summary, fields)


def _state_flag(value: str | None, on: str = "مفعّل", off: str = "متوقف") -> str:
    v = (value or "").strip()
    if v == "1":
        return on
    if v == "0":
        return off
    return "غير معروف"


def _multi(value: str | None, mapping: dict[str, str] | None = None) -> str:
    """Dual-SIM properties return commas-separated values like READY,READY."""
    raw = (value or "").strip()
    if not raw or raw == "null":
        return "غير معروف"
    out: list[str] = []
    for part in raw.split(","):
        part = part.strip()
        if not part:
            continue
        label = mapping.get(part, part) if mapping else part
        if label not in out:
            out.append(label)
    return "، ".join(out) if out else "غير معروف"


def _test_network(safe) -> dict[str, Any]:
    wifi = _state_flag(safe("settings", "get", "global", "wifi_on"))
    bt = _state_flag(safe("settings", "get", "global", "bluetooth_on"))
    airplane = _state_flag(safe("settings", "get", "global", "airplane_mode_on"))
    mobile = _state_flag(safe("settings", "get", "global", "mobile_data"))
    sim_map = {"READY": "جاهزة", "LOADED": "جاهزة", "ABSENT": "غير موجودة",
               "PIN_REQUIRED": "تحتاج رمز PIN", "PUK_REQUIRED": "تحتاج رمز PUK",
               "NOT_READY": "غير جاهزة", "LOCKED": "مقفلة", "UNKNOWN": "غير معروفة"}
    sim = _multi(safe("getprop", "gsm.sim.state"), sim_map)
    operator = _multi(safe("getprop", "gsm.operator.alpha"))
    net_map = {"IWLAN": "VoWiFi (IWLAN)", "LTE": "4G (LTE)", "NR": "5G (NR)",
               "HSPA+": "3G+ (HSPA+)", "HSPA": "3G (HSPA)", "UMTS": "3G (UMTS)",
               "EDGE": "2G (EDGE)", "GPRS": "2G (GPRS)", "GSM": "2G (GSM)"}
    net_type = _multi(safe("getprop", "gsm.network.type"), net_map)
    fields = [
        _field("Wi-Fi", wifi),
        _field("بيانات الجوال", mobile),
        _field("البلوتوث", bt),
        _field("وضع الطيران", airplane),
        _field("حالة الشريحة", sim),
        _field("المشغّل", operator),
        _field("نوع الشبكة", net_type),
    ]
    known = any(v != "غير معروف" for v in (wifi, bt, sim, operator, net_type))
    return _result(
        "فحص الشبكة والاتصال",
        "ok" if known else "unknown",
        "قراءة إعدادات الاتصال متاحة. جرّب مكالمة واتصال Wi-Fi للتحقق يدوياً."
        if known else "تعذرت قراءة إعدادات الاتصال عبر ADB.",
        fields)


def _test_fingerprint(safe) -> dict[str, Any]:
    features = safe("pm", "list", "features")
    if features is None:
        return _result("فحص مستشعر البصمة", "unknown",
                       "تعذرت قراءة خصائص النظام عبر ADB.",
                       [_field("مستشعر البصمة", "غير معروف")])
    supported = "android.hardware.fingerprint" in features
    fields = [_field("مستشعر البصمة", "مدعوم" if supported else "غير مدعوم على هذا الجهاز")]
    return _result(
        "فحص مستشعر البصمة",
        "ok" if supported else "info",
        "الجهاز يدعم مستشعر البصمة." if supported else "لم يظهر دعم مستشعر البصمة في خصائص الجهاز.",
        fields)


TESTS = [
    ("charging", _test_charging),
    ("screen", _test_screen),
    ("sensors", _test_sensors),
    ("camera", _test_camera),
    ("audio", _test_audio),
    ("network", _test_network),
    ("fingerprint", _test_fingerprint),
]


_REPORTS: dict[str, dict[str, Any]] = {}
MAX_REPORTS = 50


def list_catalog() -> dict[str, Any]:
    return {"services": SERVICE_CATALOG, "read_only": True}


def _store_report(result: dict[str, Any]) -> dict[str, Any]:
    rid = uuid.uuid4().hex[:12]
    _REPORTS[rid] = result
    while len(_REPORTS) > MAX_REPORTS:
        _REPORTS.pop(next(iter(_REPORTS)))
    return {**result, "report_id": rid}


def run_test(serial: str, test_id: str = "full") -> dict[str, Any]:
    test_id = (test_id or "").strip()
    safe = _runner(serial)
    if test_id == "full":
        sections = [fn(safe) for _, fn in TESTS]
        ok = sum(1 for s in sections if s["status"] == "ok")
        review = sum(1 for s in sections if s["status"] == "warn")
        unknown = sum(1 for s in sections if s["status"] == "unknown")
        overall = "warn" if review else ("ok" if ok else "unknown")
        summary = (f"اكتمل فحص {len(sections)} أقسام: {ok} سليم، "
                   f"{review} يحتاج مراجعة، {unknown} غير معروف.")
        return _store_report({"platform": "Android", "serial": serial, "test": "full",
                              "name": "فحص العتاد الشامل", "read_only": True,
                              "status": overall, "summary": summary, "sections": sections})
    test = dict(TESTS).get(test_id)
    if not test:
        raise ValueError("خدمة الفحص غير موجودة")
    result = test(safe)
    result.update({"platform": "Android", "serial": serial, "test": test_id, "read_only": True})
    return _store_report(result)


STATUS_LABELS = {"ok": "سليم", "warn": "يحتاج مراجعة", "unknown": "غير معروف", "info": "معلومة"}


def report_html(report_id: str) -> str:
    report = _REPORTS.get(report_id)
    if not report:
        raise ValueError("التقرير غير موجود. أعد تشغيل الفحص ثم افتح التقرير من جديد.")
    e = html.escape
    shop_name = os.getenv("SHOP_NAME", "AutoRepair")
    shop_contact = " — ".join(x for x in (os.getenv("SHOP_PHONE", ""),
                                          os.getenv("SHOP_ADDRESS", "")) if x)
    status = report.get("status", "")
    sections = report.get("sections") or [report]
    blocks = []
    for sec in sections:
        rows = "".join(
            f'<tr><th>{e(str(f.get("label", "")))}</th><td>{e(str(f.get("value", "")))}</td></tr>'
            for f in (sec.get("fields") or []))
        sec_status = sec.get("status", "")
        note = (f'<p class="note">{e(str(sec.get("summary", "")))}</p>'
                if sec.get("summary") else "")
        blocks.append(
            f'<section class="block"><div class="sec-head"><h2>{e(str(sec.get("name", "")))}</h2>'
            f'<span class="badge {e(str(sec_status))}">{e(STATUS_LABELS.get(sec_status, str(sec_status)))}</span>'
            f'</div>{note}<table>{rows}</table></section>')
    date = datetime.now().strftime("%Y-%m-%d %H:%M")
    return f"""<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>تقرير فحص الجهاز — {e(str(report.get("serial", "")))}</title>
<style>
  body{{font-family:"Segoe UI",Tahoma,Arial,sans-serif;background:#f1f5f9;color:#0f172a;margin:0;padding:24px}}
  .report{{max-width:680px;margin:0 auto;background:#fff;border:1px solid #cbd5e1;border-radius:12px;padding:24px}}
  h1{{margin:0 0 4px;font-size:22px}}
  .meta{{color:#475569;font-size:13px;margin:0 0 4px}}
  .overall{{display:inline-block;margin:8px 0 4px;padding:3px 11px;border-radius:999px;font-size:12.5px;border:1px solid #cbd5e1}}
  .overall.ok,.badge.ok{{background:#dcfce7;color:#166534;border-color:#86efac}}
  .overall.warn,.badge.warn{{background:#fef3c7;color:#92400e;border-color:#fcd34d}}
  .overall.unknown,.badge.unknown{{background:#fee2e2;color:#991b1b;border-color:#fca5a5}}
  .badge{{display:inline-block;padding:2px 10px;border-radius:999px;font-size:12px;background:#e0f2fe;color:#075985;border:1px solid #7dd3fc;white-space:nowrap}}
  .block{{margin-top:18px}}
  .sec-head{{display:flex;justify-content:space-between;align-items:center;gap:8px}}
  h2{{font-size:16px;margin:0}}
  .note{{color:#475569;font-size:13px;margin:4px 0 6px}}
  table{{width:100%;border-collapse:collapse;font-size:14px;margin-bottom:6px}}
  th,td{{padding:7px 9px;border-bottom:1px solid #e2e8f0;text-align:right;vertical-align:top}}
  th{{width:42%;color:#475569;font-weight:600}}
  td{{font-family:Consolas,monospace;direction:ltr;text-align:right;overflow-wrap:anywhere}}
  .foot{{margin-top:20px;color:#64748b;font-size:12px;line-height:1.7}}
  .toolbar{{max-width:680px;margin:14px auto 0;display:flex;gap:8px;justify-content:center}}
  .toolbar button{{padding:9px 22px;border:0;border-radius:9px;background:#2563eb;color:#fff;font-family:inherit;font-size:14px;cursor:pointer}}
  .toolbar button.close{{background:#64748b}}
  @media print{{body{{background:#fff;padding:0}}.report{{border:0;padding:0}}.toolbar{{display:none}}}}
</style></head><body>
<div class="report">
  <h1>{e(shop_name)} — تقرير فحص الجهاز</h1>
  {f'<p class="meta">{e(shop_contact)}</p>' if shop_contact else ''}
  <p class="meta">الجهاز: {e(str(report.get("serial", "")))} — التاريخ: {e(date)}</p>
  <p class="meta">{e(str(report.get("name", "فحص الجهاز")))}</p>
  <span class="overall {e(str(status))}">{e(STATUS_LABELS.get(status, str(status)))}</span>
  <p class="note">{e(str(report.get("summary", "")))}</p>
  {''.join(blocks)}
  <p class="foot">هذا التقرير للقراءة فقط ولا يغيّر إعدادات الجهاز. بعض الاختبارات تحتاج تجربة يدوية على الجهاز.</p>
</div>
<div class="toolbar">
  <button onclick="window.print()">طباعة التقرير</button>
  <button class="close" onclick="window.close()">إغلاق</button>
</div>
</body></html>"""


# ---------- unified customer report (diagnosis + repair service) ----------
_CUSTOMER_REPORTS: dict[str, dict[str, Any]] = {}
MAX_CUSTOMER_REPORTS = 50


def get_report(report_id: str) -> dict[str, Any] | None:
    return _REPORTS.get(report_id)


def build_customer_report(serial: str, diagnosis: dict[str, Any],
                          service: dict[str, Any] | None = None) -> dict[str, Any]:
    if not isinstance(diagnosis, dict) or diagnosis.get("serial") != serial:
        raise ValueError("بيانات التشخيص لا تطابق الجهاز المحدد؛ أعد التشخيص.")
    if service is not None and service.get("serial") != serial:
        raise ValueError("نتيجة فحص خدمة الصيانة تخص جهازاً آخر.")
    rid = "cr-" + uuid.uuid4().hex[:12]
    now = datetime.now()
    _CUSTOMER_REPORTS[rid] = {"serial": serial, "diagnosis": diagnosis, "service": service,
                              "service_test": (service or {}).get("test"), "created_at": now}
    while len(_CUSTOMER_REPORTS) > MAX_CUSTOMER_REPORTS:
        _CUSTOMER_REPORTS.pop(next(iter(_CUSTOMER_REPORTS)))
    return {"report_id": rid, "url": f"/api/customer/report/{rid}", "serial": serial,
            "has_service": service is not None, "created_at": now.strftime("%Y-%m-%d %H:%M")}


def _diagnosis_notes(diag: dict[str, Any]) -> list[str]:
    """Simple rule-based notes from the real readings. Not a final fault diagnosis."""
    summary = diag.get("summary") or {}
    b = summary.get("battery") or {}
    st = summary.get("storage") or {}
    lg = summary.get("logcat") or {}
    notes: list[str] = []
    level = b.get("level_percent")
    if level is None:
        notes.append("قراءة مستوى البطارية غير متاحة.")
    elif level < 20:
        notes.append(f"مستوى البطارية منخفض ({level}%).")
    temp = b.get("temperature_c")
    if temp is not None and temp >= 40:
        notes.append(f"حرارة البطارية مرتفعة ({temp}°م).")
    health = b.get("health")
    if health in ("تالف", "يتجاوز الحرارة", "يتجاوز الجهد", "بارد", "خطأ غير محدد"):
        notes.append(f"حالة البطارية تحتاج مراجعة: {health}.")
    used = st.get("used_percent")
    if used is not None and used >= 90:
        notes.append(f"مساحة التخزين شبه ممتلئة ({used}%).")
    errors = lg.get("errors")
    if errors is not None and errors >= 20:
        notes.append(f"عدد كبير من أخطاء سجل النظام ({errors} خطأ).")
    if not notes:
        notes.append("لا توجد ملاحظات حرجة في القراءات المتاحة.")
    return notes


def customer_report_html(report_id: str) -> str:
    item = _CUSTOMER_REPORTS.get(report_id)
    if not item:
        raise ValueError("تقرير العميل غير موجود. أنشئ التقرير من جديد.")
    diag = item["diagnosis"]
    service = item.get("service")
    serial = item["serial"]
    e = html.escape
    shop_name = os.getenv("SHOP_NAME", "AutoRepair")
    shop_contact = " — ".join(x for x in (os.getenv("SHOP_PHONE", ""),
                                          os.getenv("SHOP_ADDRESS", "")) if x)
    props = diag.get("properties") or {}
    summary = diag.get("summary") or {}
    b = summary.get("battery") or {}
    st = summary.get("storage") or {}
    pk = summary.get("packages") or {}
    lg = summary.get("logcat") or {}
    date = item["created_at"].strftime("%Y-%m-%d %H:%M")

    def val(v: Any) -> str:
        return e(str(v)) if v not in (None, "") else "—"

    device_rows = "".join(
        f'<tr><th>{label}</th><td class="v">{val(v)}</td></tr>' for label, v in (
            ("الشركة المصنعة", props.get("ro.product.manufacturer")),
            ("الطراز", props.get("ro.product.model")),
            ("إصدار Android", props.get("ro.build.version.release")),
            ("مستوى API", props.get("ro.build.version.sdk")),
            ("الرقم التسلسلي", serial),
        ))

    def metric(value: Any, label: str, sub: str = "") -> str:
        sub_html = f'<div class="m-sub">{e(sub)}</div>' if sub else ""
        return (f'<div class="metric"><div class="m-val">{val(value)}</div>'
                f'<div class="m-lab">{e(label)}</div>{sub_html}</div>')

    level = b.get("level_percent")
    temp = b.get("temperature_c")
    bat_sub = " • ".join(str(x) for x in (
        b.get("status"), b.get("health"), f"{temp}°م" if temp is not None else None) if x)
    st_sub = (f'مستخدم {st.get("used")} من {st.get("size")} — متاح {st.get("available")}'
              if st.get("used") and st.get("size") else "")
    pk_note = "تعذرت القراءة" if pk.get("error") else "تطبيق مثبت من المستخدم"
    metrics = "".join((
        metric(f"{level}%" if level is not None else "—", "البطارية", bat_sub),
        metric(f'{st.get("used_percent")}%' if st.get("used_percent") is not None else "—",
               "التخزين /data", st_sub),
        metric(pk.get("count") if isinstance(pk.get("count"), int) else "—", "تطبيقات المستخدم", pk_note),
        metric(lg.get("errors") if lg.get("errors") is not None else "—", "أخطاء سجل النظام",
               f'{lg.get("lines", 0)} سطر • {lg.get("warnings", 0)} تحذير'),
    ))
    notes_html = "".join(f"<li>{e(n)}</li>" for n in _diagnosis_notes(diag))

    if service:
        sections = service.get("sections") or [service]
        status = service.get("status", "")
        blocks = []
        for sec in sections:
            rows = "".join(
                f'<tr><th>{e(str(f.get("label", "")))}</th><td>{e(str(f.get("value", "")))}</td></tr>'
                for f in (sec.get("fields") or []))
            sec_status = sec.get("status", "")
            note = f'<p class="note">{e(str(sec.get("summary", "")))}</p>' if sec.get("summary") else ""
            blocks.append(
                f'<div class="sec"><div class="sec-head"><h3>{e(str(sec.get("name", "")))}</h3>'
                f'<span class="badge {e(str(sec_status))}">{e(STATUS_LABELS.get(sec_status, str(sec_status)))}</span>'
                f'</div>{note}<table>{rows}</table></div>')
        service_html = (
            f'<p class="meta">{e(str(service.get("name", "فحص خدمة الصيانة")))}'
            f' <span class="overall {e(str(status))}">{e(STATUS_LABELS.get(status, str(status)))}</span></p>'
            f'<p class="note">{e(str(service.get("summary", "")))}</p>' + "".join(blocks))
    else:
        service_html = '<p class="note">لم تُجرَ خدمة صيانة ضمن هذا التقرير.</p>'

    return f"""<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>تقرير العميل — {e(str(serial))}</title>
<style>
  @page{{size:A4;margin:13mm}}
  *{{box-sizing:border-box}}
  body{{font-family:"Segoe UI",Tahoma,Arial,sans-serif;background:#eef2f7;color:#0f172a;margin:0;padding:24px 16px}}
  .report{{max-width:820px;margin:0 auto;background:#fff;border:1px solid #cbd5e1;border-radius:12px;padding:28px 30px;box-shadow:0 6px 24px rgba(15,23,42,.08)}}
  .head{{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;border-bottom:3px solid #1d4ed8;padding-bottom:14px}}
  .brand{{font-size:13px;font-weight:700;color:#1d4ed8;letter-spacing:.4px}}
  h1{{margin:4px 0 2px;font-size:23px}}
  .shop{{font-size:15px;font-weight:600;margin-top:2px}}
  .meta{{color:#475569;font-size:13px;margin:3px 0}}
  .doc{{text-align:left;font-size:12.5px;color:#475569;white-space:nowrap;line-height:1.8}}
  .doc strong{{color:#0f172a}}
  h2{{font-size:16px;margin:22px 0 8px;padding-right:9px;border-right:4px solid #1d4ed8;line-height:1.3}}
  .metrics{{display:grid;grid-template-columns:repeat(4,1fr);gap:9px}}
  .metric{{border:1px solid #cbd5e1;border-radius:9px;padding:9px 10px;background:#f8fafc}}
  .m-val{{font-size:20px;font-weight:700;color:#0f172a;line-height:1.2}}
  .m-lab{{font-size:12px;color:#475569;margin-top:2px}}
  .m-sub{{font-size:11px;color:#64748b;margin-top:3px;line-height:1.5}}
  ul{{margin:6px 0 0;padding-right:20px;color:#334155;font-size:13.5px;line-height:1.9}}
  table{{width:100%;border-collapse:collapse;font-size:13.5px;margin:4px 0 10px}}
  th,td{{padding:6px 9px;border-bottom:1px solid #e2e8f0;text-align:right;vertical-align:top}}
  th{{width:38%;color:#475569;font-weight:600}}
  td{{font-family:Consolas,monospace;direction:ltr;text-align:right;overflow-wrap:anywhere}}
  td.v{{font-family:inherit}}
  .badge{{display:inline-block;padding:1px 10px;border-radius:999px;font-size:12px;background:#e0f2fe;color:#075985;border:1px solid #7dd3fc;white-space:nowrap}}
  .badge.ok{{background:#dcfce7;color:#166534;border-color:#86efac}}
  .badge.warn{{background:#fef3c7;color:#92400e;border-color:#fcd34d}}
  .badge.unknown{{background:#fee2e2;color:#991b1b;border-color:#fca5a5}}
  .overall{{display:inline-block;padding:2px 10px;border-radius:999px;font-size:12px;border:1px solid #cbd5e1;vertical-align:middle}}
  .overall.ok{{background:#dcfce7;color:#166534;border-color:#86efac}}
  .overall.warn{{background:#fef3c7;color:#92400e;border-color:#fcd34d}}
  .overall.unknown{{background:#fee2e2;color:#991b1b;border-color:#fca5a5}}
  .sec{{margin-top:12px}}
  .sec-head{{display:flex;justify-content:space-between;align-items:center;gap:8px}}
  h3{{font-size:14.5px;margin:0}}
  .note{{color:#475569;font-size:13px;margin:4px 0 6px;line-height:1.7}}
  .signs{{display:flex;justify-content:space-between;gap:24px;margin-top:34px;font-size:13px;color:#334155}}
  .signs div{{flex:1;border-top:1px dashed #94a3b8;padding-top:8px}}
  .foot{{margin-top:18px;color:#64748b;font-size:11.5px;line-height:1.8;border-top:1px solid #e2e8f0;padding-top:10px}}
  .toolbar{{max-width:820px;margin:14px auto 0;display:flex;gap:8px;justify-content:center;align-items:center;flex-wrap:wrap}}
  .toolbar button{{padding:10px 24px;border:0;border-radius:9px;background:#2563eb;color:#fff;font-family:inherit;font-size:14px;font-weight:600;cursor:pointer}}
  .toolbar button.close{{background:#64748b}}
  .toolbar .hint{{font-size:12px;color:#64748b;width:100%;text-align:center}}
  @media print{{
    body{{background:#fff;padding:0}}
    .report{{max-width:none;border:0;border-radius:0;padding:0;box-shadow:none}}
    .toolbar{{display:none}}
    .sec,.metric,.signs{{break-inside:avoid}}
    h2{{break-after:avoid}}
  }}
</style></head><body>
<div class="report">
  <div class="head">
    <div>
      <div class="brand">AutoRepair AI</div>
      <div class="shop">{e(shop_name)}</div>
      {f'<p class="meta">{e(shop_contact)}</p>' if shop_contact else ''}
      <h1>تقرير فحص الجهاز للعميل</h1>
      <p class="meta">تقرير موحّد: التشخيص البرمجي + نتيجة خدمة الصيانة — قراءة فقط</p>
    </div>
    <div class="doc">
      رقم التقرير: <strong>{e(str(report_id))}</strong><br>
      التاريخ: {e(date)}<br>
      الجهاز: <strong>{e(str(serial))}</strong>
    </div>
  </div>

  <h2>بيانات الجهاز</h2>
  <table>{device_rows}</table>

  <h2>ملخص التشخيص البرمجي</h2>
  <div class="metrics">{metrics}</div>
  <p class="note">ملاحظات تلقائية مبنية على القراءات أعلاه (ليست تشخيصاً نهائياً للأعطال):</p>
  <ul>{notes_html}</ul>

  <h2>نتيجة خدمة الصيانة</h2>
  {service_html}

  <div class="signs">
    <div>توقيع الفني: ....................................</div>
    <div>توقيع العميل: ....................................</div>
  </div>
  <p class="foot">هذا التقرير للقراءة فقط ولا يغيّر إعدادات الجهاز. كل الفحوصات نُفّذت عبر ADB على الجهاز المحدد وقت إنشاء التقرير. بعض اختبارات العتاد تحتاج تأكيداً يدوياً من العميل.</p>
</div>
<div class="toolbar">
  <button onclick="window.print()">طباعة / حفظ PDF</button>
  <button class="close" onclick="window.close()">إغلاق</button>
  <div class="hint">لحفظ ملف PDF: اضغط الزر ثم اختر «Save as PDF» أو «حفظ بتنسيق PDF» من نافذة الطباعة.</div>
</div>
</body></html>"""
