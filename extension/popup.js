const startBtn = document.getElementById("startBtn");
const stopBtn  = document.getElementById("stopBtn");
const statusEl = document.getElementById("status");
const msgEl    = document.getElementById("msg");
const dot      = document.getElementById("dot");

// ── Check current recording state when popup opens ───────────────────────────
chrome.runtime.sendMessage({ action: "STATUS" }, (res) => {
  if (res?.recording) setUI(true);
});

// ── Start recording ───────────────────────────────────────────────────────────
startBtn.addEventListener("click", () => {
  setMsg("Starting capture...", false);
  chrome.runtime.sendMessage({ action: "START" }, (res) => {
    if (res?.ok) {
      setUI(true);
      setMsg("Recording both sides ✅", false);
    } else {
      setMsg("Error: " + (res?.error || "Unknown error"), true);
    }
  });
});

// ── Stop recording and trigger download ───────────────────────────────────────
stopBtn.addEventListener("click", () => {
  setMsg("Saving recording...", false);
  chrome.runtime.sendMessage({ action: "STOP" }, (res) => {
    setUI(false);
    if (res?.ok && res.dataUrl) {
      // Trigger file download
      const filename = `meetborg_${formatDate()}.webm`;
      const a = document.createElement("a");
      a.href = res.dataUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setMsg(`✅ Saved: ${filename}`, false);
    } else {
      setMsg("Error: " + (res?.error || "Unknown error"), true);
    }
  });
});

// ── Helpers ───────────────────────────────────────────────────────────────────
function setUI(isRecording) {
  if (isRecording) {
    startBtn.style.display = "none";
    stopBtn.style.display  = "block";
    statusEl.textContent   = "🔴 Recording in progress...";
    statusEl.className     = "recording";
    dot.className          = "dot recording";
  } else {
    startBtn.style.display = "block";
    stopBtn.style.display  = "none";
    statusEl.textContent   = "Idle — Ready to record";
    statusEl.className     = "";
    dot.className          = "dot";
  }
}

function setMsg(text, isError) {
  msgEl.textContent = text;
  msgEl.className   = isError ? "error" : "";
}

function formatDate() {
  const now = new Date();
  return now.toISOString().replace(/[:.]/g, "-").slice(0, 19);
}
