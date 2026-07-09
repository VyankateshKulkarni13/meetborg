import uvicorn
from fastapi import FastAPI, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from fastapi.responses import HTMLResponse
from pydantic import BaseModel
import webbrowser
import threading
import requests
from pathlib import Path
import os

from audio_engine import AudioEngine
from fastapi.middleware.cors import CORSMiddleware

# ── Config ────────────────────────────────────────────────────────────────────
BACKEND_URL = "http://localhost:8000/api/v1"
COMPANION_PORT = 5000

CONFIG_DIR = Path.home() / ".meetborg"
CONFIG_DIR.mkdir(parents=True, exist_ok=True)
TOKEN_FILE = CONFIG_DIR / "token.txt"
USER_FILE  = CONFIG_DIR / "username.txt"

app = FastAPI(title="MeetBorg Companion API")

# Allow the Chrome Extension (meet.google.com) and local UI (localhost) to hit this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://meet.google.com", "http://localhost:5000", "http://127.0.0.1:5000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory="static"), name="static")
audio_engine = AudioEngine()


# ── Helpers ───────────────────────────────────────────────────────────────────
def _read_token() -> str | None:
    """Safely read the stored JWT token. Returns None if not found."""
    if TOKEN_FILE.exists():
        t = TOKEN_FILE.read_text().strip()
        return t if t else None
    return None

def _read_username() -> str | None:
    """Safely read the stored username. Returns None if not found."""
    if USER_FILE.exists():
        u = USER_FILE.read_text().strip()
        return u if u else None
    return None

def _clear_session():
    """Delete both token and username files."""
    if TOKEN_FILE.exists():
        TOKEN_FILE.unlink()
    if USER_FILE.exists():
        USER_FILE.unlink()

def _save_session(token: str, username: str):
    """Persist the session to disk."""
    TOKEN_FILE.write_text(token)
    USER_FILE.write_text(username)

def _require_token() -> str:
    """Raise 401 if not logged in, otherwise return the token."""
    token = _read_token()
    if not token:
        raise HTTPException(status_code=401, detail="Not logged in. Please log in to the Companion App first.")
    return token


# ── Models ────────────────────────────────────────────────────────────────────
class StartRequest(BaseModel):
    url: str

class AuthRequest(BaseModel):
    username: str
    password: str

class SettingsRequest(BaseModel):
    loopback_id: str
    mic_id: str


# ── UI ────────────────────────────────────────────────────────────────────────
@app.get("/", response_class=HTMLResponse)
async def serve_ui():
    html_path = Path("static/index.html")
    if not html_path.exists():
        raise HTTPException(status_code=404, detail="UI not found")
    return html_path.read_text(encoding="utf-8")


# ── Auth Proxy Endpoints ──────────────────────────────────────────────────────
@app.post("/api/register")
async def register(req: AuthRequest):
    """Register a new user and auto-login on success."""
    try:
        resp = requests.post(
            f"{BACKEND_URL}/auth/register",
            json={"username": req.username, "password": req.password},
            timeout=10
        )
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=503, detail=f"Cannot reach backend server: {e}")

    if resp.status_code == 201:
        # Auto-login after successful registration
        return await login(req)

    # Surface the backend's exact error message to the UI
    try:
        detail = resp.json().get("detail", "Registration failed")
    except Exception:
        detail = resp.text or "Registration failed"
    raise HTTPException(status_code=resp.status_code, detail=detail)


@app.post("/api/login")
async def login(req: AuthRequest):
    """Login with username/password. Saves token to disk on success."""
    try:
        resp = requests.post(
            f"{BACKEND_URL}/auth/login",
            json={"username": req.username, "password": req.password},
            timeout=10
        )
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=503, detail=f"Cannot reach backend server: {e}")

    if resp.status_code == 200:
        data = resp.json()
        token = data.get("access_token")
        if not token:
            raise HTTPException(status_code=500, detail="Backend returned no token")
        _save_session(token, req.username)
        return {"status": "success", "username": req.username}

    # Surface the backend's exact error message to the UI
    try:
        detail = resp.json().get("detail", "Incorrect username or password")
    except Exception:
        detail = "Incorrect username or password"
    raise HTTPException(status_code=401, detail=detail)


@app.get("/api/me")
async def get_me():
    """
    Returns the currently logged-in user.
    Also validates the token against the backend to catch expiry.
    """
    token = _read_token()
    username = _read_username()

    if not token or not username:
        _clear_session()
        raise HTTPException(status_code=401, detail="Not logged in")

    # Validate token with backend (best-effort – if backend is down we trust the local cache)
    try:
        resp = requests.get(
            f"{BACKEND_URL}/auth/me",
            headers={"Authorization": f"Bearer {token}"},
            timeout=5
        )
        if resp.status_code == 401:
            # Token is definitely expired/invalid – force re-login
            _clear_session()
            raise HTTPException(status_code=401, detail="Session expired. Please log in again.")
        # Any other non-200 (e.g. 503 backend down) → we still let the user in
    except requests.exceptions.ConnectionError:
        # Backend is offline — assume still logged in
        pass

    return {"status": "success", "username": username}


@app.post("/api/logout")
async def logout():
    """Clear the saved session."""
    _clear_session()
    return {"status": "success"}


# ── Recording Endpoints ───────────────────────────────────────────────────────
@app.post("/api/start")
async def start_meeting(req: StartRequest):
    """Called by the UI when the user clicks 'Join Meeting'. Just validates auth."""
    _require_token()
    if not req.url:
        raise HTTPException(status_code=400, detail="Missing URL")
    # The frontend opens the browser directly. The extension auto-detects join.
    return {"status": "success", "message": "Monitoring started. Extension will auto-record when you enter the meeting."}


@app.post("/api/internal/start")
async def internal_start_meeting():
    """
    Called by the Chrome Extension content.js when it detects the 'Leave call' button.
    Starts the audio recording engine.
    """
    token = _read_token()
    if not token:
        # If somehow the user is not logged in, we still try to start — the upload will fail gracefully
        print("[Companion] WARNING: /api/internal/start called but no session found.")
    
    success, msg = audio_engine.start_recording()
    if not success:
        raise HTTPException(status_code=500, detail=f"Audio engine error: {msg}")

    return {"status": "success", "message": "Recording started via auto-detect"}


@app.post("/api/internal/stop")
async def internal_stop_meeting():
    """
    Called by the Chrome Extension content.js when the 'Leave call' button disappears.
    Stops the recording and uploads to the cloud backend.
    """
    return await _do_stop()


@app.post("/api/stop")
async def stop_meeting():
    """Called by the UI 'Stop Meeting' button."""
    _require_token()
    return await _do_stop()


async def _do_stop():
    """Shared stop logic - stops engine, uploads, deletes local file."""
    audio_path = audio_engine.stop_recording()

    if not audio_path or not Path(audio_path).exists():
        # Recording may have already been stopped or was too short
        return {"status": "warning", "message": "No audio was captured or recording already stopped."}

    token = _read_token()
    if not token:
        # Can't upload - keep the file locally so it isn't lost
        return {"status": "warning", "message": f"Not logged in. Audio saved locally at {audio_path}. Log in and retry."}

    try:
        print(f"[Companion] Uploading {audio_path} to backend...")
        headers = {"Authorization": f"Bearer {token}"}
        
        mime_type = "audio/ogg" if str(audio_path).endswith(".ogg") else "audio/wav"

        with open(audio_path, "rb") as f:
            resp = requests.post(
                f"{BACKEND_URL}/audio/upload",
                files={"file": (Path(audio_path).name, f, mime_type)},
                headers=headers,
                timeout=120
            )

        if resp.status_code == 200:
            # Delete the temp file only after a confirmed successful upload
            try:
                os.remove(wav_path)
                print(f"[Companion] Local temp file deleted: {wav_path}")
            except Exception as e:
                print(f"[Companion] Warning: could not delete temp file: {e}")
            return {"status": "success", "message": "Uploaded and secured in cloud.", "backend_response": resp.json()}

        elif resp.status_code == 401:
            # Token expired mid-session
            _clear_session()
            return {"status": "error", "message": "Upload failed: session expired. Please log in again."}
        else:
            raise HTTPException(status_code=resp.status_code, detail=f"Backend upload failed: {resp.text}")

    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=503, detail=f"Cannot reach backend: {e}")


@app.get("/api/status")
async def get_status():
    return {
        "is_auto_record_enabled": True,
        "is_recording": audio_engine._recording,
        "is_logged_in": _read_token() is not None
    }


# ── Dashboard Endpoints ───────────────────────────────────────────────────────
@app.get("/api/recordings")
async def get_recordings():
    token = _require_token()
    try:
        resp = requests.get(
            f"{BACKEND_URL}/meetings",
            headers={"Authorization": f"Bearer {token}"},
            timeout=10
        )
        if resp.status_code == 200:
            return resp.json()
        raise HTTPException(status_code=resp.status_code, detail=resp.text)
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=503, detail=f"Cannot fetch recordings: {e}")


@app.get("/api/meetings/{meeting_id}/status")
async def get_meeting_backend_status(meeting_id: str):
    token = _require_token()
    try:
        resp = requests.get(
            f"{BACKEND_URL}/meetings/{meeting_id}/status",
            headers={"Authorization": f"Bearer {token}"},
            timeout=10
        )
        if resp.status_code == 200:
            return resp.json()
        raise HTTPException(status_code=resp.status_code, detail=resp.text)
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=503, detail=f"Cannot fetch meeting status: {e}")


@app.get("/api/meetings/{meeting_id}/insights")
async def get_meeting_insights(meeting_id: str):
    token = _require_token()
    try:
        resp = requests.get(
            f"{BACKEND_URL}/meetings/{meeting_id}/insights",
            headers={"Authorization": f"Bearer {token}"},
            timeout=10
        )
        if resp.status_code == 200:
            return resp.json()
        raise HTTPException(status_code=resp.status_code, detail=resp.text)
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=503, detail=f"Cannot fetch meeting insights: {e}")


@app.delete("/api/recordings/{meeting_id}")
async def delete_recording(meeting_id: str):
    token = _require_token()
    try:
        resp = requests.delete(
            f"{BACKEND_URL}/meetings/{meeting_id}",
            headers={"Authorization": f"Bearer {token}"},
            timeout=10
        )
        if resp.status_code == 204:
            return {"status": "success"}
        raise HTTPException(status_code=resp.status_code, detail=resp.text)
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=503, detail=f"Cannot delete recording: {e}")


@app.get("/api/devices")
async def get_devices():
    import soundcard as sc
    try:
        all_speakers_names = {s.name for s in sc.all_speakers()}
        all_mics = sc.all_microphones(include_loopback=True)
        loopbacks = [{"id": d.name, "name": d.name} for d in all_mics if d.name in all_speakers_names]
        mics      = [{"id": d.name, "name": d.name} for d in sc.all_microphones()]
        return {
            "loopbacks": loopbacks,
            "mics": mics,
            "active_loopback": audio_engine.loopback_device.name if audio_engine.loopback_device else None,
            "active_mic":      audio_engine.mic_device.name      if audio_engine.mic_device      else None,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to enumerate audio devices: {e}")


@app.post("/api/settings")
async def update_settings(req: SettingsRequest):
    import soundcard as sc
    try:
        all_devices = sc.all_microphones(include_loopback=True)
        loopback = next((d for d in all_devices   if d.name == req.loopback_id), None)
        mic      = next((d for d in sc.all_microphones() if d.name == req.mic_id), None)
        if loopback:
            audio_engine.loopback_device = loopback
        if mic:
            audio_engine.mic_device = mic
        return {"status": "success", "message": "Settings saved"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to apply settings: {e}")


# ── Server ────────────────────────────────────────────────────────────────────
def open_browser():
    import time
    time.sleep(1.5)
    webbrowser.open(f"http://localhost:{COMPANION_PORT}")

def run_server():
    print("🚀 Starting MeetBorg Secure Companion App")
    threading.Thread(target=open_browser, daemon=True).start()
    uvicorn.run(app, host="127.0.0.1", port=COMPANION_PORT, log_level="info")

if __name__ == "__main__":
    run_server()
