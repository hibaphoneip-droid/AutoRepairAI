import sqlite3, json, os
from datetime import datetime, timezone


def connect():
    path = os.getenv("DATABASE_PATH", "autorepair.db")
    con = sqlite3.connect(path)
    con.execute("""CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at TEXT NOT NULL, event_type TEXT NOT NULL,
        device TEXT, payload TEXT NOT NULL
    )""")
    con.commit()
    return con


def log(event_type: str, device: str | None, payload: dict):
    con = connect()
    con.execute("INSERT INTO events(created_at,event_type,device,payload) VALUES(?,?,?,?)",
                (datetime.now(timezone.utc).isoformat(), event_type, device,
                 json.dumps(payload, ensure_ascii=False)))
    con.commit()
    con.close()


def _row_to_event(r):
    return {"id": r[0], "created_at": r[1], "event_type": r[2], "device": r[3],
            "payload": json.loads(r[4])}


def recent(limit: int = 30, event_type: str | None = None):
    con = connect()
    if event_type:
        rows = con.execute(
            "SELECT id,created_at,event_type,device,payload FROM events "
            "WHERE event_type=? ORDER BY id DESC LIMIT ?", (event_type, limit)).fetchall()
    else:
        rows = con.execute(
            "SELECT id,created_at,event_type,device,payload FROM events "
            "ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
    con.close()
    return [_row_to_event(r) for r in rows]


def _all_events():
    con = connect()
    rows = con.execute(
        "SELECT id,created_at,event_type,device,payload FROM events ORDER BY id DESC").fetchall()
    con.close()
    return [_row_to_event(r) for r in rows]


def event_status(ev: dict) -> str:
    """Classify a logged event as success, failed, pending or cancelled."""
    event_type = ev.get("event_type")
    p = ev.get("payload") or {}
    if not isinstance(p, dict):
        p = {}
    if event_type == "transfer":
        state = p.get("state")
        if state == "done":
            return "success"
        if state == "error":
            return "failed"
        if state == "cancelled":
            return "cancelled"
        return "pending"
    if event_type == "action":
        st = p.get("status")
        if st == "approval_required":
            return "pending"
        if st == "error" or p.get("error"):
            return "failed"
        return "success"
    if p.get("error"):
        return "failed"
    return "success"


def query_history(q: str = "", event_type: str = "", status: str = "",
                  date_from: str = "", date_to: str = "",
                  limit: int = 25, offset: int = 0):
    events = _all_events()
    q = (q or "").strip().lower()
    event_type = (event_type or "").strip()
    status = (status or "").strip()
    date_from = (date_from or "").strip()[:10]
    date_to = (date_to or "").strip()[:10]
    if event_type:
        events = [e for e in events if e["event_type"] == event_type]
    if date_from:
        events = [e for e in events if (e["created_at"] or "")[:10] >= date_from]
    if date_to:
        events = [e for e in events if (e["created_at"] or "")[:10] <= date_to]
    if q:
        events = [e for e in events
                  if q in (e["device"] or "").lower()
                  or q in (e["event_type"] or "").lower()
                  or q in json.dumps(e["payload"], ensure_ascii=False).lower()]
    if status:
        events = [e for e in events if event_status(e) == status]
    try:
        limit = int(limit)
        offset = int(offset)
    except (TypeError, ValueError):
        limit, offset = 25, 0
    limit = max(1, min(limit, 100))
    offset = max(0, offset)
    total = len(events)
    items = events[offset:offset + limit]
    for e in items:
        e["status"] = event_status(e)
    return {"items": items, "total": total, "limit": limit, "offset": offset,
            "has_more": offset + len(items) < total}


def stats():
    events = _all_events()
    by_type: dict[str, int] = {}
    status_counts = {"success": 0, "failed": 0, "pending": 0, "cancelled": 0}
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    today_count = 0
    for ev in events:
        by_type[ev["event_type"]] = by_type.get(ev["event_type"], 0) + 1
        status_counts[event_status(ev)] += 1
        if (ev["created_at"] or "").startswith(today):
            today_count += 1
    return {"total": len(events), "today": today_count, **status_counts, "by_type": by_type}


def export_history_csv(q: str = "", event_type: str = "", status: str = "",
                       date_from: str = "", date_to: str = "", limit: int = 2000) -> str:
    data = query_history(q=q, event_type=event_type, status=status,
                         date_from=date_from, date_to=date_to, limit=100, offset=0)
    # query_history caps a single page at 100; collect pages up to limit.
    items = list(data["items"])
    offset = len(items)
    limit = max(1, min(int(limit or 2000), 10000))
    while data["has_more"] and offset < limit:
        data = query_history(q=q, event_type=event_type, status=status,
                             date_from=date_from, date_to=date_to, limit=100, offset=offset)
        if not data["items"]:
            break
        items.extend(data["items"])
        offset = len(items)
    lines = ["id,created_at,event_type,status,device,payload"]
    for e in items[:limit]:
        payload = json.dumps(e["payload"], ensure_ascii=False).replace('"', '""')
        device = (e["device"] or "").replace('"', '""')
        lines.append(f'{e["id"]},{e["created_at"]},{e["event_type"]},{e["status"]},'
                     f'"{device}","{payload}"')
    return "\ufeff" + "\n".join(lines) + "\n"
