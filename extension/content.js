/**
 * content.js — Injected into Google Meet tab
 *
 * Simpler approach: record mic directly with MediaRecorder here in the Meet
 * tab (where mic permission already exists). On stop, download the mic
 * recording as a separate .webm file.
 *
 * No PCM chunking, no message passing of audio data — just a clean recorder.
 */

let micRecorder = null;
let micChunks = [];
let micStream = null;

// ── Listen for commands from background.js ────────────────────────────────────
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {

  // PING — used by background.js to detect if this script is already injected
  if (msg.action === "PING") {
    sendResponse({ ok: true });
    return;
  }

  if (msg.action === "START_MIC") {
    startMicRecording()
      .then(() => sendResponse({ ok: true }))
      .catch((err) => {
        console.error("[MeetBorg] Mic error:", err);
        sendResponse({ ok: false, error: err.message });
      });
    return true; // async
  }

  if (msg.action === "STOP_MIC") {
    stopMicRecording()
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }
});

// ── Start mic recording ───────────────────────────────────────────────────────
async function startMicRecording() {
  if (micRecorder) return; // already recording

  // getUserMedia works here because Google Meet already has mic permission
  micStream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
    },
    video: false,
  });

  micChunks = [];

  const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
    ? "audio/webm;codecs=opus"
    : "audio/webm";

  micRecorder = new MediaRecorder(micStream, { mimeType });

  micRecorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) micChunks.push(e.data);
  };

  micRecorder.start(1000);
  console.log("[MeetBorg] ✅ Mic recording started inside Meet tab");
}

// ── Stop mic recording and download ──────────────────────────────────────────
function stopMicRecording() {
  return new Promise((resolve, reject) => {
    if (!micRecorder || micRecorder.state === "inactive") {
      resolve(); // nothing to stop
      return;
    }

    micRecorder.onstop = () => {
      try {
        const blob = new Blob(micChunks, { type: "audio/webm" });
        console.log("[MeetBorg] Mic blob size:", blob.size);

        // Download mic recording directly from the page context
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `meetborg_mic_${formatDate()}.webm`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 5000);

        // Cleanup
        micChunks = [];
        micRecorder = null;
        micStream?.getTracks().forEach((t) => t.stop());
        micStream = null;

        resolve();
      } catch (err) {
        reject(err);
      }
    };

    micRecorder.stop();
  });
}

function formatDate() {
  return new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
}

// ── Companion App Auto-Start/Stop Integration ─────────────────────────────
let isLive = false;
setInterval(() => {
  // Check if the leave button exists (meaning we are IN a live meeting)
  const leaveBtn = document.querySelector('[aria-label*="Leave call" i], [data-tooltip*="Leave call" i], [aria-label*="End call" i]');
  
  if (leaveBtn) {
    if (!isLive) {
      isLive = true;
      console.log("[MeetBorg] Detected [LIVE] - notifying Companion App to start recording via background script");
      chrome.runtime.sendMessage({ action: "API_START" });
    }
  } else {
    // Only mark as ENDED if it was previously live (avoids marking the 'Ready to join' screen as ENDED immediately)
    if (isLive) {
      isLive = false;
      console.log("[MeetBorg] Detected [ENDED] - notifying Companion App to stop recording via background script");
      chrome.runtime.sendMessage({ action: "API_STOP" });
    }
  }
}, 500);

// Also handle the case where the user simply closes the tab or navigates away while live
window.addEventListener("beforeunload", () => {
  if (isLive) {
    isLive = false;
    console.log("[MeetBorg] Tab closing while [LIVE] - notifying Companion App to stop recording");
    // Use navigator.sendBeacon or fetch keepalive if possible, or just standard sendMessage 
    // Since background.js handles the API call, we can just message it.
    chrome.runtime.sendMessage({ action: "API_STOP" });
  }
});
