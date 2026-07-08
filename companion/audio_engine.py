import soundcard as sc
import numpy as np
import wave
import threading
import datetime
from pathlib import Path

class AudioEngine:
    def __init__(self, output_dir=None):
        self.sample_rate = 44100
        self.channels = 1
        self.chunk_frames = 4096
        self.output_dir = output_dir or (Path.home() / ".meetborg" / "recordings")
        self.output_dir.mkdir(parents=True, exist_ok=True)
        
        self._recording = False
        self._loopback_data = []
        self._mic_data = []
        self._lock = threading.Lock()
        self._threads = []
        
        self.loopback_device = None
        self.mic_device = None
        
    def setup_devices(self):
        """Find default loopback (speaker output) and microphone."""
        all_devices = sc.all_microphones(include_loopback=True)
        
        loopback_names = [s.name for s in sc.all_speakers()]
        loopback_devices = [d for d in all_devices if d.name in loopback_names]
        
        default_speaker = sc.default_speaker()
        self.loopback_device = next(
            (d for d in loopback_devices if d.name == default_speaker.name),
            loopback_devices[0] if loopback_devices else None
        )
        self.mic_device = sc.default_microphone()
        
        return {
            "loopback": self.loopback_device.name if self.loopback_device else None,
            "mic": self.mic_device.name if self.mic_device else None
        }

    def _loopback_thread(self):
        try:
            with self.loopback_device.recorder(samplerate=self.sample_rate, channels=self.channels, blocksize=self.chunk_frames) as rec:
                while self._recording:
                    chunk = rec.record(numframes=self.chunk_frames)
                    with self._lock:
                        self._loopback_data.append(chunk.copy())
        except Exception as e:
            print(f"[AudioEngine] Loopback ERROR: {e}")

    def _mic_thread(self):
        try:
            with self.mic_device.recorder(samplerate=self.sample_rate, channels=self.channels, blocksize=self.chunk_frames) as rec:
                while self._recording:
                    chunk = rec.record(numframes=self.chunk_frames)
                    with self._lock:
                        self._mic_data.append(chunk.copy())
        except Exception as e:
            print(f"[AudioEngine] Mic ERROR: {e}")

    def start_recording(self):
        if self._recording:
            return False, "Already recording"
            
        if not self.loopback_device or not self.mic_device:
            self.setup_devices()
            if not self.loopback_device or not self.mic_device:
                return False, "Missing audio devices (loopback or mic)"

        self._loopback_data = []
        self._mic_data = []
        self._recording = True
        
        t1 = threading.Thread(target=self._loopback_thread, daemon=True)
        t2 = threading.Thread(target=self._mic_thread, daemon=True)
        self._threads = [t1, t2]
        t1.start()
        t2.start()
        
        return True, "Recording started"

    def stop_recording(self) -> str:
        if not self._recording:
            return None
            
        self._recording = False
        for t in self._threads:
            t.join(timeout=3)
        self._threads = []
        
        return self._save_and_mix()

    def _save_and_mix(self) -> str:
        with self._lock:
            loopback_arr = np.concatenate(self._loopback_data, axis=0) if self._loopback_data else np.array([])
            mic_arr = np.concatenate(self._mic_data, axis=0) if self._mic_data else np.array([])

        min_len = min(len(loopback_arr), len(mic_arr))
        if min_len == 0:
            return None

        loopback_arr = loopback_arr[:min_len]
        mic_arr = mic_arr[:min_len]

        mixed = (loopback_arr + mic_arr) / 2.0
        peak = np.max(np.abs(mixed))
        if peak > 0:
            mixed = mixed / peak * 0.9

        pcm = (mixed * 32767).astype(np.int16)
        
        timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = self.output_dir / f"meetborg_ui_{timestamp}.wav"

        with wave.open(str(filename), 'wb') as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(self.sample_rate)
            wf.writeframes(pcm.tobytes())

        return str(filename)
