/**
 * background.js — Service Worker / Coordinator
 *
 * 1. Gets tab capture stream ID (only possible here)
 * 2. Injects content.js into the Meet tab programmatically (fixes "Receiving end does not exist")
 * 3. Tells content.js to start mic capture in the Meet tab
 * 4. Forwards mic PCM chunks from content.js → offscreen.js
 * 5. On STOP: tells content.js to stop, tells offscreen to finalize
 */

let offscreenCreated = false;
let activeMeetTabId = null;

// ── Inject content script on demand (handles already-open tabs) ──────────────
async function ensureContentScript(tabId) {
  try {
    // Ping the content script — if it responds, it's already injected
    await chrome.tabs.sendMessage(tabId, { action: "PING" });
  } catch (_) {
    // No response means content.js is not there yet — inject it now
    console.log("[MeetBorg] Content script not found, injecting now...");
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["content.js"],
    });
    // Give it a moment to initialise
    await new Promise((r) => setTimeout(r, 300));
  }
}

// ── Ensure offscreen document exists ─────────────────────────────────────────
async function ensureOffscreen() {
  const existing = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"],
  });
  if (existing.length > 0) { offscreenCreated = true; return; }
  if (offscreenCreated) return;

  await chrome.offscreen.createDocument({
    url: "offscreen.html",
    reasons: ["USER_MEDIA"],
    justification: "Mix and record tab audio with mic for meeting capture",
  });
  offscreenCreated = true;
}

function toOffscreen(msg) {
  return new Promise((res) => chrome.runtime.sendMessage({ ...msg, target: "offscreen" }, res));
}

// ── Message router ────────────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {

  // Forward mic PCM chunks from content script → offscreen
  if (msg.action === "MIC_CHUNK") {
    chrome.runtime.sendMessage({ ...msg, target: "offscreen" });
    return;
  }

  if (msg.action === "START") {
    (async () => {
      try {
        // Find active Meet tab
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab) throw new Error("No active tab found");
        activeMeetTabId = tab.id;

        // Get tab stream ID (must happen in service worker)
        const streamId = await new Promise((resolve, reject) => {
          chrome.tabCapture.getMediaStreamId(
            { targetTabId: tab.id },
            (id) => {
              if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
              else resolve(id);
            }
          );
        });

        // Ensure offscreen document is ready
        await ensureOffscreen();

        // Start tab audio capture in offscreen
        const offResult = await toOffscreen({ action: "START_RECORDING", streamId });
        if (!offResult?.ok) throw new Error(offResult?.error || "Offscreen start failed");

        // Ensure content script is injected (fixes "Receiving end does not exist"
        // for tabs that were already open before the extension was loaded)
        await ensureContentScript(activeMeetTabId);

        // Tell content script to start mic capture
        await chrome.tabs.sendMessage(activeMeetTabId, { action: "START_MIC" });


        // Update badge
        chrome.action.setBadgeText({ text: "REC" });
        chrome.action.setBadgeBackgroundColor({ color: "#dc2626" });

        sendResponse({ ok: true });
      } catch (err) {
        sendResponse({ ok: false, error: err.message });
      }
    })();
    return true;
  }

  if (msg.action === "STOP") {
    (async () => {
      try {
        // Stop mic capture in Meet tab
        if (activeMeetTabId) {
          try {
            await chrome.tabs.sendMessage(activeMeetTabId, { action: "STOP_MIC" });
          } catch (_) { /* tab may be gone */ }
          activeMeetTabId = null;
        }

        // Stop recording in offscreen and get the audio data
        const result = await toOffscreen({ action: "STOP_RECORDING" });

        chrome.action.setBadgeText({ text: "" });
        sendResponse(result);
      } catch (err) {
        sendResponse({ ok: false, error: err.message });
      }
    })();
    return true;
  }

  if (msg.action === "STATUS") {
    (async () => {
      try {
        const result = await toOffscreen({ action: "GET_STATUS" });
        sendResponse(result);
      } catch (_) {
        sendResponse({ recording: false });
      }
    })();
    return true;
  }
  if (msg.action === "API_START") {
    fetch("http://127.0.0.1:5000/api/internal/start", { method: "POST" })
      .then(r => r.json())
      .then(data => sendResponse({ ok: true, data }))
      .catch(e => sendResponse({ ok: false, error: e.message }));
    return true;
  }

  if (msg.action === "API_STOP") {
    fetch("http://127.0.0.1:5000/api/internal/stop", { method: "POST" })
      .then(r => r.json())
      .then(data => sendResponse({ ok: true, data }))
      .catch(e => sendResponse({ ok: false, error: e.message }));
    return true;
  }
});
