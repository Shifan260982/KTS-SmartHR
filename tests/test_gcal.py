from datetime import datetime, timedelta, timezone

from app import gcal, graph


class FixedNow(datetime):
    @classmethod
    def now(cls, tz=None):
        return datetime(2026, 12, 21, 2, 30, tzinfo=timezone.utc)  # Monday 08:00 in Asia/Kolkata


def test_three_15_minute_rounds_with_30_minute_breaks(monkeypatch):
    monkeypatch.setattr(gcal, "datetime", FixedNow)
    monkeypatch.setattr(graph, "TIMEZONE", __import__("zoneinfo").ZoneInfo("Asia/Kolkata"))
    # HR is busy 09:30-10:00 IST (04:00-04:30 UTC)
    busy = [{"start": "2026-12-21T04:00:00Z", "end": "2026-12-21T04:30:00Z"}]
    monkeypatch.setattr(gcal, "_call", lambda *a, **k: {"calendars": {"primary": {"busy": busy}}})

    slots = gcal.free_slots()
    ist = [s["start"].astimezone(graph.TIMEZONE).strftime("%H:%M") for s in slots]

    # 09:00 would leave no break before the 09:30 meeting, so the first round is 10:30 (30 min after it ends),
    # then each next round starts after the 15-minute round plus a 30-minute break.
    assert ist == ["10:30", "11:15", "12:00"]
    assert all(s["end"] - s["start"] == timedelta(minutes=15) for s in slots)
