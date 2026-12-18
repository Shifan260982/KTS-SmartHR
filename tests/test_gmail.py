import email
import email.policy
from email.message import EmailMessage

from app import gmail


def _raw() -> bytes:
    message = EmailMessage()
    message["From"] = "Website <me@gmail.com>"
    message["Reply-To"] = "candidate@example.com"
    message["Subject"] = "[JOB-1023] Application"
    message.set_content("First name: Asha\nLast name: Rao\nEmail: candidate@example.com\n")
    message.add_attachment(b"resume text", maintype="text", subtype="plain", filename="asha.txt")
    message.add_attachment(b"\x89PNG", maintype="image", subtype="png", filename="logo.png")
    return message.as_bytes()


def test_gmail_message_reads_like_graph(monkeypatch):
    monkeypatch.setattr(gmail, "USER", "me@gmail.com")
    parsed = email.message_from_bytes(_raw(), policy=email.policy.default)
    monkeypatch.setitem(gmail._fetched, "7", parsed)

    message = gmail._as_graph("7", parsed)
    details = gmail.applicant(message)

    assert message["from"] is None  # our own address is never the candidate
    assert message["hasAttachments"]
    assert details["candidate_email"] == "candidate@example.com"
    assert details["candidate_name"] == "Asha Rao"
    assert gmail.resume_attachments("7") == [("asha.txt", b"resume text")]
    assert gmail.resume_attachments("missing") == []
