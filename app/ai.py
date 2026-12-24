import os
import httpx

SYSTEM = """أنت مساعد تشخيص صيانة هواتف. حلل الأدلة التقنية فقط.
لا تفترض أن العطل مؤكد. لا تقترح تجاوز FRP أو Activation Lock أو كلمات المرور.
لا تطلب مسح البيانات أو التفليش كخطوة تلقائية. أخرج تشخيصاً موجزاً،
درجة ثقة، أدلة، وخطوات فحص آمنة. لا تصدر أوامر shell قابلة للتنفيذ."""


def provider_status() -> dict:
    provider = os.getenv("AI_PROVIDER", "none").lower()
    info = {"provider": provider, "ready": provider in {"none", "ollama", "openai"},
            "label": "قواعد محلية فقط"}
    if provider == "ollama":
        info["label"] = "Ollama محلي"
        info["model"] = os.getenv("OLLAMA_MODEL", "qwen2.5:7b")
    elif provider == "openai":
        info["label"] = "API خارجي"
        info["model"] = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
        info["ready"] = bool(os.getenv("OPENAI_API_KEY", ""))
    elif provider != "none":
        info["ready"] = False
        info["label"] = "إعداد غير معروف"
    return info


def rules_analysis(report: dict) -> dict:
    """Deterministic checks over the structured summary. No AI needed."""
    summary = report.get("summary") or {}
    battery = summary.get("battery") or {}
    storage = summary.get("storage") or {}
    logcat = summary.get("logcat") or {}
    packages = summary.get("packages") or {}
    findings: list[dict] = []

    def add(severity: str, title: str, detail: str):
        findings.append({"severity": severity, "title": title, "detail": detail})

    level = battery.get("level_percent")
    if level is not None and level <= 15:
        add("warn", "مستوى البطارية منخفض", f"المستوى {level}%. افحص الشاحن ومنفذ الشحن.")
    temp = battery.get("temperature_c")
    if temp is not None and temp >= 40:
        add("warn", "حرارة البطارية مرتفعة", f"القراءة {temp}°م. أوقف الاستخدام الثقيل وافحص البطارية.")
    health = battery.get("health")
    if health and health not in {"جيد", "غير معروف"}:
        add("danger", "حالة البطارية غير جيدة", f"أبلغ النظام عن الحالة: {health}.")
    if battery.get("status") == "جاري الشحن" and level is not None and level < 100:
        add("info", "الجهاز على الشاحن", "أكمل الفحص أثناء الشحن لمراقبة ثبات القراءة.")

    used = storage.get("used_percent")
    if used is not None and used >= 90:
        add("warn", "مساحة التخزين شبه ممتلئة",
            f"المستخدم {used}% من مساحة /data. قد يسبب ذلك تباطؤاً أو أخطاء تطبيقات.")

    errors = logcat.get("errors")
    if errors is not None and errors >= 20:
        add("warn", "أخطاء كثيرة في سجل النظام",
            f"عدد أخطاء E في العينة: {errors}. راجع التطبيقات الأكثر خطأً.")
    elif errors:
        add("info", "أخطاء محدودة في السجل", f"عدد أخطاء E في العينة: {errors}.")

    if packages.get("error"):
        add("info", "تعذر قراءة قائمة التطبيقات", "تحقق من صلاحيات ADB على الجهاز.")
    elif packages.get("count") is not None:
        add("info", "تطبيقات المستخدم", f"عدد التطبيقات المثبتة من المستخدم: {packages['count']}.")

    if not findings:
        add("ok", "لا مؤشرات خطر واضحة", "لم تظهر قراءات غير طبيعية في البطارية أو التخزين أو السجل.")

    severity_rank = {"danger": 3, "warn": 2, "info": 1, "ok": 0}
    top = max(severity_rank.get(f["severity"], 0) for f in findings)
    confidence = "medium" if any(f["severity"] in {"warn", "danger"} for f in findings) else "low"
    lines = []
    if any(f["severity"] == "danger" for f in findings):
        lines.append("توجد مؤشرات تحتاج انتباهاً فورياً. راجع التفاصيل أدناه.")
    elif any(f["severity"] == "warn" for f in findings):
        lines.append("توجد ملاحظات تستحق الفحص. لا يعني ذلك تأكيد عطل.")
    else:
        lines.append("لم تجد القواعد المحلية مشكلة واضحة في القراءات المتاحة.")
    lines.append("هذه قراءة أولية من القواعد المحلية فقط، وليست تشخيصاً نهائياً.")
    return {"provider": "rules-only", "analysis": "\n".join(lines),
            "confidence": confidence, "findings": findings, "severity": 
            ("danger" if top == 3 else "warn" if top == 2 else "ok")}


async def analyze(report: dict) -> dict:
    provider = os.getenv("AI_PROVIDER", "none").lower()
    if provider == "none":
        return rules_analysis(report)
    if provider not in {"ollama", "openai"}:
        return {"error": "AI_PROVIDER يجب أن يكون none أو ollama أو openai"}
    prompt = SYSTEM + "\n\nبيانات التشخيص:\n" + str(report)[:14000]
    rules = rules_analysis(report)
    async with httpx.AsyncClient(timeout=45) as client:
        try:
            if provider == "ollama":
                url = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/") + "/api/generate"
                r = await client.post(url, json={
                    "model": os.getenv("OLLAMA_MODEL", "qwen2.5:7b"),
                    "prompt": prompt, "stream": False})
                r.raise_for_status()
                return {"provider": "ollama", "analysis": r.json().get("response", ""),
                        "confidence": "medium", "findings": rules["findings"],
                        "severity": rules["severity"]}
            key = os.getenv("OPENAI_API_KEY", "")
            if not key:
                return {"provider": "openai", "error": "OPENAI_API_KEY غير مضبوط"}
            url = os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/") + "/chat/completions"
            r = await client.post(url, headers={"Authorization": f"Bearer {key}"},
                json={"model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
                      "messages": [{"role": "user", "content": prompt}], "temperature": 0.2})
            r.raise_for_status()
            return {"provider": "openai",
                    "analysis": r.json()["choices"][0]["message"]["content"],
                    "confidence": "medium", "findings": rules["findings"],
                    "severity": rules["severity"]}
        except httpx.HTTPError as e:
            return {"provider": provider, "error": f"فشل الاتصال بمزود الذكاء الاصطناعي: {e}",
                    "analysis": rules["analysis"], "confidence": rules["confidence"],
                    "findings": rules["findings"], "severity": rules["severity"]}
