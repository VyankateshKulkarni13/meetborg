"""
MeetBorg Audio Companion
========================
Captures bilateral meeting audio:
  - Loopback  → what comes out of your speakers (other participants)
  - Microphone → your voice

Runs as a simple system tray app on Windows.
Press Start before joining, Stop when done.
Audio is saved as a WAV file and optionally sent to the backend.
"""

import soundcard as sc
import numpy as np
import wave
import threading
import time
import os
import sys
import datetime
import requests
from pathlib import Path

# Force UTF-8 output on Windows
sys.stdout.reconfigure(encoding='utf-8')


# ── Config ────────────────────────────────────────────────────────────────────
SAMPLE_RATE    = 44100
CHANNELS       = 1          # mono is enough for transcription
CHUNK_FRAMES   = 4096       # frames per read (~93ms)
OUTPUT_DIR     = Path.home() / ".meetborg" / "recordings"
BACKEND_URL    = "http://localhost:8000/api/v1"   # your FastAPI backend
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

# ── Global state ──────────────────────────────────────────────────────────────
_recording      = False
_loopback_data  = []
_mic_data       = []
_lock           = threading.Lock()
_threads        = []

# ── Device detection ──────────────────────────────────────────────────────────

def find_devices():
    """
    Find the best loopback device (speaker output) and microphone.
    Returns (loopback_device, mic_device)
    """
    all_devices = sc.all_microphones(include_loopback=True)

    # Loopback devices are output devices surfaced as inputs
    loopback_devices = [d for d in all_devices if d.name in [
        s.name for s in sc.all_speakers()
    ]]
    mic_devices = [d for d in all_devices if d not in loopback_devices]

    # Pick default speaker for loopback
    default_speaker = sc.default_speaker()
    loopback = next(
        (d for d in loopback_devices if d.name == default_speaker.name),
        loopback_devices[0] if loopback_devices else None
    )

    # Pick default mic
    mic = sc.default_microphone()

    return loopback, mic


def list_devices():
    """Print available devices for the user to choose from."""
    print("\n📢 Available Audio Devices:")
    print("─" * 50)
    all_devices = sc.all_microphones(include_loopback=True)
    loopback_names = [s.name for s in sc.all_speakers()]

    print("\n[LOOPBACK — captures others' voices]")
    loopback_devices = [d for d in all_devices if d.name in loopback_names]
    for i, d in enumerate(loopback_devices):
        print(f"  {i}: {d.name}")

    print("\n[MICROPHONE — captures your voice]")
    mic_devices = [d for d in all_devices if d.name not in loopback_names]
    for i, d in enumerate(mic_devices):
        print(f"  {i}: {d.name}")
    print()

# ── Recording threads ─────────────────────────────────────────────────────────

def _loopback_thread(device):
    """Continuously reads from the loopback device until _recording is False."""
    global _loopback_data
    try:
        with device.recorder(samplerate=SAMPLE_RATE, channels=CHANNELS, blocksize=CHUNK_FRAMES) as rec:
            print(f"  [Loopback] Recording from: {device.name}")
            while _recording:
                chunk = rec.record(numframes=CHUNK_FRAMES)
                with _lock:
                    _loopback_data.append(chunk.copy())
    except Exception as e:
        print(f"  [Loopback] ERROR: {e}")


def _mic_thread(device):
    """Continuously reads from the microphone until _recording is False."""
    global _mic_data
    try:
        with device.recorder(samplerate=SAMPLE_RATE, channels=CHANNELS, blocksize=CHUNK_FRAMES) as rec:
            print(f"  [Mic]      Recording from: {device.name}")
            while _recording:
                chunk = rec.record(numframes=CHUNK_FRAMES)
                with _lock:
                    _mic_data.append(chunk.copy())
    except Exception as e:
        print(f"  [Mic] ERROR: {e}")

# ── Start / Stop ──────────────────────────────────────────────────────────────

def start_recording(loopback_device=None, mic_device=None):
    global _recording, _loopback_data, _mic_data, _threads

    if _recording:
        print("⚠️  Already recording!")
        return

    if loopback_device is None or mic_device is None:
        loopback_device, mic_device = find_devices()

    _loopback_data = []
    _mic_data      = []
    _recording     = True

    t1 = threading.Thread(target=_loopback_thread, args=(loopback_device,), daemon=True)
    t2 = threading.Thread(target=_mic_thread,      args=(mic_device,),      daemon=True)
    _threads = [t1, t2]
    t1.start()
    t2.start()

    print("\n🔴 Recording started! (Both sides being captured)")
    print("   Press Enter to STOP recording...")


def stop_recording(meeting_id: str = None) -> Path:
    global _recording, _threads

    if not _recording:
        print("⚠️  Not recording!")
        return None

    print("\n⏹  Stopping recording...")
    _recording = False

    for t in _threads:
        t.join(timeout=3)
    _threads = []

    return _save_and_mix(meeting_id)

# ── Mixing & Saving ───────────────────────────────────────────────────────────

def _save_and_mix(meeting_id: str = None) -> Path:
    global _loopback_data, _mic_data

    with _lock:
        loopback_arr = np.concatenate(_loopback_data, axis=0) if _loopback_data else np.array([])
        mic_arr      = np.concatenate(_mic_data,      axis=0) if _mic_data      else np.array([])

    print(f"  Loopback frames : {len(loopback_arr)}")
    print(f"  Mic frames      : {len(mic_arr)}")

    # Align lengths (trim to the shorter one)
    min_len = min(len(loopback_arr), len(mic_arr))
    if min_len == 0:
        print("❌ No audio captured!")
        return None

    loopback_arr = loopback_arr[:min_len]
    mic_arr      = mic_arr[:min_len]

    # Mix: average the two streams
    mixed = (loopback_arr + mic_arr) / 2.0

    # Normalize to prevent clipping
    peak = np.max(np.abs(mixed))
    if peak > 0:
        mixed = mixed / peak * 0.9

    # Convert to 16-bit PCM
    pcm = (mixed * 32767).astype(np.int16)

    # Build filename
    timestamp  = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    meet_label = f"_{meeting_id}" if meeting_id else ""
    filename   = OUTPUT_DIR / f"meetborg{meet_label}_{timestamp}.wav"

    # Write WAV file
    with wave.open(str(filename), 'wb') as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)     # 16-bit = 2 bytes
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(pcm.tobytes())

    size_mb = filename.stat().st_size / 1024 / 1024
    print(f"\n✅ Saved: {filename}")
    print(f"   Size  : {size_mb:.2f} MB")
    print(f"   Length: {len(pcm) / SAMPLE_RATE:.1f} seconds")

    return filename

# ── Backend upload ────────────────────────────────────────────────────────────

def upload_to_backend(filepath: Path, meeting_id: str = None, token: str = None):
    """Send the WAV file to the FastAPI backend for transcription."""
    if not filepath or not filepath.exists():
        print("❌ No file to upload")
        return

    print(f"\n📤 Uploading to backend: {BACKEND_URL}")
    try:
        headers = {}
        if token:
            headers["Authorization"] = f"Bearer {token}"

        with open(filepath, "rb") as f:
            resp = requests.post(
                f"{BACKEND_URL}/audio/upload",
                files={"file": (filepath.name, f, "audio/wav")},
                data={"meeting_id": meeting_id or ""},
                headers=headers,
                timeout=120
            )

        if resp.status_code == 200:
            print(f"✅ Upload successful: {resp.json()}")
        else:
            print(f"❌ Upload failed ({resp.status_code}): {resp.text}")
    except Exception as e:
        print(f"❌ Upload error: {e}")

# ── CLI Entry Point ───────────────────────────────────────────────────────────

def main():
    print("=" * 55)
    print("  MeetBorg Audio Companion")
    print("  Bilateral Meeting Recorder (Loopback + Mic)")
    print("=" * 55)

    list_devices()

    loopback_device, mic_device = find_devices()
    print(f"🎧 Loopback device : {loopback_device.name if loopback_device else 'NOT FOUND'}")
    print(f"🎙  Mic device      : {mic_device.name if mic_device else 'NOT FOUND'}")

    if not loopback_device:
        print("\n❌ No loopback device found!")
        print("   On Windows: this should work automatically.")
        print("   On Mac: install BlackHole → https://existential.audio/blackhole/")
        sys.exit(1)

    if not mic_device:
        print("\n❌ No microphone found!")
        sys.exit(1)

    print("\n" + "─" * 55)
    print("Commands:  's' = Start  |  'q' = Stop & Save  |  'x' = Exit")
    print("─" * 55)

    filepath = None

    while True:
        try:
            cmd = input("\n> ").strip().lower()
        except (KeyboardInterrupt, EOFError):
            break

        if cmd == 's':
            meet_url = input("\n  Paste Google Meet URL (or press Enter to record without URL): ").strip()
            
            if meet_url:
                import webbrowser
                print(f"  🌐 Opening browser for: {meet_url}")
                webbrowser.open(meet_url)
                
            start_recording(loopback_device, mic_device)

        elif cmd == 'q':
            meeting_id = input("  Meeting ID (or press Enter to skip): ").strip() or None
            filepath = stop_recording(meeting_id)

            if filepath:
                upload = input("\n  Upload to backend? (y/n): ").strip().lower()
                if upload == 'y':
                    token = input("  Bearer token (or Enter to skip): ").strip() or None
                    upload_to_backend(filepath, meeting_id, token)

        elif cmd == 'x':
            if _recording:
                stop_recording()
            print("\nGoodbye 👋")
            break

        else:
            print("  Unknown command. Use: s = start, q = stop & save, x = exit")


if __name__ == "__main__":
    main()
