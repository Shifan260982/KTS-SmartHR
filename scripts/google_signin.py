"""One-time Google sign-in for SmartHR's interview calendar (Google Calendar + Meet).

Before running: in Google Cloud Console create a project, enable the Google Calendar API, set up the OAuth consent
screen (External, add your Gmail as a test user), create an OAuth client of type "Desktop app", download its JSON
to secrets/google-client.json. Then run:  .venv\\Scripts\\python.exe scripts\\google_signin.py
A browser opens; sign in as the HR account whose calendar holds the interviews. Saves secrets/google-token.json.
"""
import base64
import hashlib
import http.server
import json
import secrets
import sys
import urllib.parse
import urllib.request
import webbrowser
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app import gcal  # noqa: E402

AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
SCOPES = gcal.SCOPES + " openid email"


def main() -> None:
    if not gcal.CLIENT_FILE.is_file():
        sys.exit(f"Missing {gcal.CLIENT_FILE}: download the Desktop OAuth client JSON from Google Cloud Console first.")
    client = gcal.client()
    verifier = secrets.token_urlsafe(64)
    state = secrets.token_urlsafe(16)
    got: dict = {}

    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            got.update(urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query))
            self.send_response(200)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            self.wfile.write(b"SmartHR is connected to Google Calendar. You can close this tab.")

        def log_message(self, *_):
            pass

    server = http.server.HTTPServer(("127.0.0.1", 0), Handler)
    redirect = f"http://127.0.0.1:{server.server_port}"
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    url = AUTH_URL + "?" + urllib.parse.urlencode({
        "client_id": client["client_id"], "redirect_uri": redirect, "response_type": "code", "scope": SCOPES,
        "access_type": "offline", "prompt": "consent", "state": state,
        "code_challenge": challenge, "code_challenge_method": "S256"})
    print("Opening the browser to sign in. If it does not open, visit:\n" + url)
    webbrowser.open(url)
    while "code" not in got and "error" not in got:
        server.handle_request()
    if got.get("state", [""])[0] != state or "code" not in got:
        sys.exit(f"Sign-in failed: {got.get('error', ['state mismatch'])[0]}")

    form = {"client_id": client["client_id"], "client_secret": client["client_secret"], "code": got["code"][0],
            "code_verifier": verifier, "grant_type": "authorization_code", "redirect_uri": redirect}
    with urllib.request.urlopen(gcal.TOKEN_URL, urllib.parse.urlencode(form).encode(), timeout=30) as response:
        answer = json.loads(response.read())
    claims = json.loads(base64.urlsafe_b64decode(answer["id_token"].split(".")[1] + "=="))
    gcal.TOKEN_FILE.parent.mkdir(parents=True, exist_ok=True)
    gcal.TOKEN_FILE.write_text(json.dumps({"refresh_token": answer["refresh_token"], "email": claims.get("email")}),
                               encoding="utf-8")
    print(f"Connected as {claims.get('email')}. Saved {gcal.TOKEN_FILE}; restart the SmartHR API.")


if __name__ == "__main__":
    main()
