/**
 * offscreen.js — Records tab audio (other participants' voices)
 *
 * Simplified: only handles tab audio capture.
 * Your mic is recorded separately by content.js inside the Meet tab.
 */

let recorder = null;
let audioCtx = null;
let tabStream = null;
let chunks = [];

// ── Message handler ───────────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.target !== "offscreen") return;

  if (msg.action === "START_RECORDING") {
    startRecording(msg.streamId)
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (msg.action === "STOP_RECORDING") {
    stopRecording()
      .then((dataUrl) => sendResponse({ ok: true, dataUrl }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (msg.action === "GET_STATUS") {
    sendResponse({ recording: recorder !== null && recorder.state === "recording" });
  }
});

// ── Start recording tab audio ─────────────────────────────────────────────────
async function startRecording(streamId) {
  if (recorder) throw new Error("Already recording");

  chunks = [];

  // Open tab audio stream
  tabStream = await navigator.mediaDevices.getUserMedia({
    audio: {
      mandatory: {
        chromeMediaSource: "tab",
        chromeMediaSourceId: streamId,
      },
    },
    video: false,
  });

  const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
    ? "audio/webm;codecs=opus"
    : "audio/webm";

  recorder = new MediaRecorder(tabStream, { mimeType });

  recorder.ondataavailable = (e) => {
    if (e.data?.size > 0) chunks.push(e.data);
  };

  recorder.start(1000);
  console.log("[MeetBorg] ✅ Tab audio (others) recording started");
}

// ── Stop recording and return data URL ────────────────────────────────────────
function stopRecording() {
  return new Promise((resolve, reject) => {
    if (!recorder || recorder.state === "inactive") {
      reject(new Error("Not recording"));
      return;
    }

    recorder.onstop = async () => {
      try {
        const blob = new Blob(chunks, { type: "audio/webm" });
        const dataUrl = await blobToDataUrl(blob);
        cleanup();
        console.log("[MeetBorg] ✅ Tab audio done. Size:", blob.size, "bytes");
        resolve(dataUrl);
      } catch (err) {
        cleanup();
        reject(err);
      }
    };

    recorder.stop();
  });
}

// ── Cleanup ───────────────────────────────────────────────────────────────────
function cleanup() {
  recorder = null;
  chunks = [];
  tabStream?.getTracks().forEach((t) => t.stop());
  tabStream = null;
  if (audioCtx) { audioCtx.close(); audioCtx = null; }
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
