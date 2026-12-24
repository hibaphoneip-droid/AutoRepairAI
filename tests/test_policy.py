from app.policy import permitted_without_approval, approval_required, ACTIONS

def test_unknown_action_is_not_allowed():
    assert not permitted_without_approval("wipe_data")
    assert not approval_required("wipe_data")

def test_reboot_requires_approval():
    assert approval_required("android_reboot")
    assert not permitted_without_approval("android_reboot")

def test_no_destructive_action_registered():
    assert all(x.risk.value != "destructive" for x in ACTIONS.values())


def test_android_serial_auto_selects_only_connected_device(monkeypatch):
    from app import main
    monkeypatch.setattr(main.android, "devices", lambda: [{"id": "ABC123", "details": "model:test"}])
    assert main._resolve_android_serial(None) == "ABC123"


def test_android_serial_requires_choice_when_multiple_devices(monkeypatch):
    from app import main
    monkeypatch.setattr(main.android, "devices", lambda: [
        {"id": "ABC123", "details": "model:a"},
        {"id": "XYZ789", "details": "model:b"},
    ])
    try:
        main._resolve_android_serial(None)
    except ValueError as exc:
        assert "عدة هواتف" in str(exc)
    else:
        raise AssertionError("Expected explicit device selection")


def test_android_serial_rejects_disconnected_device(monkeypatch):
    from app import main
    monkeypatch.setattr(main.android, "devices", lambda: [{"id": "ABC123", "details": ""}])
    try:
        main._resolve_android_serial("NOT_CONNECTED")
    except ValueError as exc:
        assert "غير متصل" in str(exc)
    else:
        raise AssertionError("Expected disconnected device rejection")
