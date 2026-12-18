"""Resumes from a Gmail inbox over IMAP, for when the Microsoft 365 mailbox is not set up (it needs admin consent).

Signs in with a Google app password (Google account > Security > 2-Step Verification > App passwords), so no
OAuth app or consent screen is needed. Only reads the inbox and moves processed emails to labels; sending emails
and Teams invites still go through Microsoft 365 (app.graph).
Same interface as app.graph's receiving part: inbox, applicant, resume_attachments, move.
"""
import email
import email.policy
import imaplib
import os
from email.message import EmailMessage
from email.utils import getaddresses

from app import graph

HOST = "imap.gmail.com"
USER = os.getenv("SMARTHR_GMAIL_USER", "").strip() or None
APP_PASSWORD = os.getenv("SMARTHR_GMAIL_APP_PASSWORD", "").replace(" ", "")  # Google shows it in groups of four
TIMEOUT_SECONDS = 30
MAILBOX = USER

_fetched: dict[str, EmailMessage] = {}  # uid -> message read by the last inbox() call, for its attachments


def configured() -> bool:
    return bool(USER and APP_PASSWORD)


def _connect() -> imaplib.IMAP4_SSL:
    try:
        imap = imaplib.IMAP4_SSL(HOST, timeout=TIMEOUT_SECONDS)
        imap.login(USER or "", APP_PASSWORD)
        imap.select("INBOX")
        return imap
    except imaplib.IMAP4.error as error:
        raise graph.GraphError(403, f"Gmail refused the sign-in for {USER}: {error}") from error
    except OSError as error:
        raise graph.GraphError(503, f"Gmail is unreachable ({error})") from error


def check() -> str:
    _connect().logout()
    return USER or ""


def _as_graph(uid: str, message: EmailMessage) -> dict:
    """The message in the Graph shape app.graph.applicant and the poller read."""
    def addresses(header: str) -> list[dict]:
        found = [a for _, a in getaddresses(message.get_all(header, [])) if a and a.lower() != (USER or "").lower()]
        return [{"emailAddress": {"address": a}} for a in found]

    body = message.get_body(preferencelist=("plain", "html"))
    files = [p for p in message.iter_attachments() if p.get_filename()]
    return {"id": uid, "subject": message.get("Subject", ""), "from": (addresses("From") or [None])[0],
            "replyTo": addresses("Reply-To"), "hasAttachments": bool(files),
            "body": {"content": body.get_content() if body else ""}}


def inbox(limit: int = 25) -> list[dict]:
    """Oldest emails in the inbox first; processed ones are moved out, so the inbox is the work list."""
    imap = _connect()
    try:
        uids = imap.uid("SEARCH", None, "ALL")[1][0].split()[:limit]
        _fetched.clear()
        for uid in uids:
            raw = imap.uid("FETCH", uid, "(BODY.PEEK[])")[1][0][1]  # PEEK: leaves it unread for HR
            _fetched[uid.decode()] = email.message_from_bytes(raw, policy=email.policy.default)
    finally:
        imap.logout()
    return [_as_graph(uid, message) for uid, message in _fetched.items()]


def applicant(message: dict) -> dict:
    return graph.applicant(message)


def resume_attachments(message_id: str) -> list[tuple[str, bytes]]:
    message = _fetched.get(message_id)
    if message is None:
        return []
    return [(p.get_filename(), p.get_payload(decode=True)) for p in message.iter_attachments()
            if (p.get_filename() or "").lower().endswith(graph.RESUME_TYPES) and p.get_payload(decode=True)]


def move(message_id: str, folder: str) -> None:
    """Gmail labels are IMAP folders; MOVE adds the label and takes the email out of the inbox."""
    imap = _connect()
    try:
        imap.create(f'"{folder}"')  # fails harmlessly when the label exists
        status, detail = imap.uid("MOVE", message_id, f'"{folder}"')
        if status != "OK":
            raise graph.GraphError(502, f"Gmail could not move the email to {folder}: {detail}")
    finally:
        imap.logout()


# ---------- sending (SMTP, same app password) ----------

def send(to: str, subject: str, body: str, redirect: bool = True) -> None:
    """Plain-text email from the Gmail account. redirect=False only for HR's own notices, never for candidates."""
    import smtplib
    if redirect:
        to, subject = graph._deliver(to, subject)
    message = EmailMessage()
    message["From"], message["To"], message["Subject"] = USER, to, subject
    message.set_content(body)
    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=TIMEOUT_SECONDS) as smtp:
            smtp.login(USER or "", APP_PASSWORD)
            smtp.send_message(message)
    except smtplib.SMTPAuthenticationError as error:
        raise graph.GraphError(403, f"Gmail refused the sign-in for {USER}") from error
    except (smtplib.SMTPException, OSError) as error:
        raise graph.GraphError(503, f"Gmail could not send the email ({error})") from error
