import pytest

from app import services


def _sample_diagnosis(serial="SER123"):
    return {
        "platform": "Android", "serial": serial,
        "properties": {"ro.product.manufacturer": "samsung", "ro.product.model": "SM-A525F",
                       "ro.build.version.release": "14", "ro.build.version.sdk": "34"},
        "summary": {
            "battery": {"level_percent": 15, "temperature_c": 41.5, "status": "غير مشحون", "health": "جيد"},
            "storage": {"used_percent": 93, "used": "98G", "size": "106G", "available": "8G"},
            "packages": {"count": 41, "names": [], "error": False},
            "logcat": {"lines": 100, "errors": 25, "warnings": 3, "top_tags": []},
        },
    }


def _sample_service(serial="SER123"):
    return {"platform": "Android", "serial": serial, "test": "charging", "name": "فحص البطارية والشحن",
            "read_only": True, "status": "warn", "summary": "قراءة تجريبية",
            "sections": [{"name": "البطارية", "status": "warn", "summary": "ملاحظة",
                          "fields": [{"label": "المستوى", "value": "15%"}]}]}


def test_customer_report_combines_diagnosis_and_service():
    created = services.build_customer_report("SER123", _sample_diagnosis(), _sample_service())
    html_out = services.customer_report_html(created["report_id"])
    assert created["url"] == f"/api/customer/report/{created['report_id']}"
    assert created["has_service"] is True
    assert "تقرير فحص الجهاز للعميل" in html_out
    assert "SM-A525F" in html_out
    assert "فحص البطارية والشحن" in html_out
    assert "المستوى" in html_out
    assert "مستوى البطارية منخفض (15%)." in html_out
    assert "حرارة البطارية مرتفعة (41.5°م)." in html_out
    assert "مساحة التخزين شبه ممتلئة (93%)." in html_out
    assert "عدد كبير من أخطاء سجل النظام (25 خطأ)." in html_out
    assert "طباعة / حفظ PDF" in html_out


def test_customer_report_without_service_is_marked():
    created = services.build_customer_report("SER123", _sample_diagnosis(), None)
    html_out = services.customer_report_html(created["report_id"])
    assert created["has_service"] is False
    assert "لم تُجرَ خدمة صيانة ضمن هذا التقرير." in html_out
    assert "لا توجد ملاحظات" not in html_out


def test_customer_report_escapes_html():
    diag = _sample_diagnosis()
    diag["properties"]["ro.product.model"] = "<script>alert(1)</script>"
    created = services.build_customer_report("SER123", diag, _sample_service())
    html_out = services.customer_report_html(created["report_id"])
    assert "<script>alert(1)</script>" not in html_out
    assert "&lt;script&gt;alert(1)&lt;/script&gt;" in html_out


def test_customer_report_rejects_wrong_device():
    with pytest.raises(ValueError):
        services.build_customer_report("OTHER", _sample_diagnosis(), _sample_service())
    with pytest.raises(ValueError):
        services.build_customer_report("SER123", _sample_diagnosis(), _sample_service("OTHER"))
    with pytest.raises(ValueError):
        services.customer_report_html("cr-does-not-exist")
