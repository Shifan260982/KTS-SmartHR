"""Google Calendar for interviews, when Microsoft 365 is not set up: free slots in HR's own calendar and a Google Meet
booking whose invite Google emails to the candidate.

HR signs in once with scripts/google_signin.py (their own consent, no admin), which saves a refresh token.
Files (git-ignored): secrets/google-client.json, the OAuth client (Desktop app) from Google Cloud Console, and
secrets/google-token.json, written by the sign-in.
"""
import hashlib
import json
import os
import time as clock
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

from app import graph

API = "https://www.googleapis.com/calendar/v3"
TOKEN_URL = "https://oauth2.googleapis.com/token"
SCOPES = "https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.freebusy"
CLIENT_FILE = Path(os.getenv("SMARTHR_GOOGLE_CLIENT", "secrets/google-client.json"))
TOKEN_FILE = Path(os.getenv("SMARTHR_GOOGLE_TOKEN", "secrets/google-token.json"))
TIMEOUT_SECONDS = 30
ROUND_MINUTES, BREAK_MINUTES = 15, 30  # a first round is 15 minutes, with a 30-minute break around it

_access: dict = {}


def configured() -> bool:
    return CLIENT_FILE.is_file() and TOKEN_FILE.is_file()


def client() -> dict:
    data = json.loads(CLIENT_FILE.read_text(encoding="utf-8"))
    return data.get("installed") or data.get("web") or data


def account() -> str | None:
    return json.loads(TOKEN_FILE.read_text(encoding="utf-8")).get("email") if configured() else None


def _token() -> str:
    if _access.get("expires", 0) > clock.time() + 60:
        return _access["token"]
    if not configured():
        raise graph.GraphError(503, "Google Calendar is not connected: run scripts/google_signin.py")
    c = client()
    form = {"client_id": c["client_id"], "client_secret": c["client_secret"], "grant_type": "refresh_token",
            "refresh_token": json.loads(TOKEN_FILE.read_text(encoding="utf-8"))["refresh_token"]}
    try:
        with urllib.request.urlopen(TOKEN_URL, urllib.parse.urlencode(form).encode(), timeout=TIMEOUT_SECONDS) as r:
            answer = json.loads(r.read())
    except urllib.error.HTTPError as error:
        raise graph.GraphError(403, "Google sign-in expired or was revoked: run scripts/google_signin.py again "
                                    f"({error.read().decode(errors='replace')[:200]})") from error
    except (urllib.error.URLError, TimeoutError) as error:
        raise graph.GraphError(503, f"Google is unreachable ({error})") from error
    _access.update(token=answer["access_token"], expires=clock.time() + answer.get("expires_in", 3600))
    return _access["token"]


def _call(method: str, path: str, body: dict | None = None) -> dict:
    request = urllib.request.Request(f"{API}{path}", method=method,
                                     data=json.dumps(body).encode() if body is not None else None,
                                     headers={"Authorization": f"Bearer {_token()}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
            raw = response.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as error:
        try:
            detail = json.loads(error.read())["error"]["message"]
        except (ValueError, KeyError, TypeError):
            detail = error.reason
        raise graph.GraphError(error.code, f"Google Calendar: {detail}") from error
    except (urllib.error.URLError, TimeoutError) as error:
        raise graph.GraphError(503, f"Google Calendar is unreachable ({error})") from error


def _iso(moment: datetime) -> str:
    return moment.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def free_slots(count: int = 3) -> list[dict]:
    """The next `count` 15-minute rounds in HR's calendar (working hours, Mon-Fri, coming week), each with 30 free
    minutes before and after it, so rounds never run back to back with each other or with other meetings."""
    step = graph.SLOT_STEP_MINUTES
    start = (datetime.now(timezone.utc) + timedelta(hours=1)).replace(minute=0, second=0, microsecond=0)
    end = start + timedelta(days=graph.SEARCH_DAYS)
    answer = _call("POST", "/freeBusy", {"timeMin": _iso(start), "timeMax": _iso(end), "items": [{"id": "primary"}]})
    busy = [(datetime.fromisoformat(b["start"].replace("Z", "+00:00")) - timedelta(minutes=BREAK_MINUTES),
             datetime.fromisoformat(b["end"].replace("Z", "+00:00")) + timedelta(minutes=BREAK_MINUTES))
            for b in answer.get("calendars", {}).get("primary", {}).get("busy", [])]
    cells = int((end - start).total_seconds() // (step * 60))
    view = "".join("2" if any(b0 < start + timedelta(minutes=(i + 1) * step) and start + timedelta(minutes=i * step) < b1
                              for b0, b1 in busy) else "0" for i in range(cells))
    return graph.slots_from_view(view, start, ROUND_MINUTES, count, gap_minutes=BREAK_MINUTES)


def create_interview(to: str, interviewer: str, subject: str, body: str, start: datetime, end: datetime,
                     transaction_id: str) -> dict:
    """A Google Meet event in HR's calendar; Google emails the invite (sendUpdates=all)."""
    to, subject = graph._deliver(to, subject)
    event_id = hashlib.sha1(transaction_id.encode()).hexdigest()  # Google's id alphabet allows hex; a retry hits 409
    own = (account() or "").lower()
    attendees = [{"email": to}] + ([{"email": interviewer}] if interviewer.lower() != own else [])
    try:
        event = _call("POST", "/calendars/primary/events?conferenceDataVersion=1&sendUpdates=all", {
            "id": event_id, "summary": subject, "description": body,
            "start": {"dateTime": _iso(start)}, "end": {"dateTime": _iso(end)}, "attendees": attendees,
            "conferenceData": {"createRequest": {"requestId": event_id, "conferenceSolutionKey": {"type": "hangoutsMeet"}}},
        })
    except graph.GraphError as error:
        if error.status != 409:
            raise
        event = _call("GET", f"/calendars/primary/events/{event_id}")  # booked before a crash: same meeting
    return {"event_id": event["id"], "join_url": event.get("hangoutLink")}
