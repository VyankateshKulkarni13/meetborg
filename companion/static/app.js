const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const trackLiveBtn = document.getElementById('trackLiveBtn');
const meetingUrlInput = document.getElementById('meetingUrl');
const statusIndicator = document.getElementById('statusIndicator');
const statusText = document.getElementById('statusText');
const timerText = document.getElementById('timerText');

const authCard = document.getElementById('authCard');
const meetingCard = document.getElementById('meetingCard');

const authBtn = document.getElementById('authBtn');
const authSwitchText = document.getElementById('authSwitchText');
const usernameInput = document.getElementById('usernameInput');
const passwordInput = document.getElementById('passwordInput');
const authTitle = document.getElementById('authTitle');
const loggedInUser = document.getElementById('loggedInUser');
const logoutBtn = document.getElementById('logoutBtn');

let timerInterval;
let statusPollInterval;
let secondsElapsed = 0;
let isLoginMode = true;

// ── INIT ─────────────────────────────────────────────────────────────────
async function checkAuthStatus() {
    try {
        const response = await fetch('/api/me');
        if (response.ok) {
            const data = await response.json();
            showMeetingCard(data.username);
        } else {
            showAuthCard();
        }
    } catch (e) {
        showAuthCard();
    }
}
checkAuthStatus();

// ── UI STATE SWITCHING ───────────────────────────────────────────────────
function hideAllViews() {
    authCard.classList.add('hidden');
    document.getElementById('dashboardView').classList.add('hidden');
    document.getElementById('recordingsView').classList.add('hidden');
    document.getElementById('settingsView').classList.add('hidden');
}

function showAuthCard() {
    hideAllViews();
    document.getElementById('sidebar').classList.add('hidden');
    document.getElementById('topNavUser').classList.add('hidden');
    authCard.classList.remove('hidden');
}

function showMeetingCard(username) {
    hideAllViews();
    document.getElementById('sidebar').classList.remove('hidden');
    document.getElementById('topNavUser').classList.remove('hidden');
    document.getElementById('dashboardView').classList.remove('hidden');
    
    // Set username — handle both raw string and object
    const name = (typeof username === 'object' && username !== null) ? (username.username || '?') : (username || '?');
    loggedInUser.textContent = `👤 ${name}`;
}

authSwitchText.addEventListener('click', () => {
    isLoginMode = !isLoginMode;
    if (isLoginMode) {
        authTitle.textContent = 'Login';
        authBtn.textContent = 'Login';
        authSwitchText.innerHTML = `Don't have an account? <span style="color: var(--primary);">Register</span>`;
    } else {
        authTitle.textContent = 'Register';
        authBtn.textContent = 'Create Account';
        authSwitchText.innerHTML = `Already have an account? <span style="color: var(--primary);">Login</span>`;
    }
});

// ── AUTH LOGIC ───────────────────────────────────────────────────────────
const authError = document.getElementById('authError');

function showAuthError(msg) {
    if (authError) {
        authError.style.background = 'rgba(255, 59, 48, 0.1)';
        authError.style.color = '#ff3b30';
        authError.style.borderColor = 'rgba(255, 59, 48, 0.2)';
        authError.textContent = msg;
        authError.style.display = 'block';
    }
}

function showAuthSuccess(msg) {
    if (authError) {
        authError.style.background = 'rgba(52, 199, 89, 0.1)';
        authError.style.color = '#34c759';
        authError.style.borderColor = 'rgba(52, 199, 89, 0.2)';
        authError.textContent = msg;
        authError.style.display = 'block';
    }
}

authBtn.addEventListener('click', async () => {
    if (authError) authError.style.display = 'none';
    const username = usernameInput.value.trim();
    const password = passwordInput.value.trim();
    
    if (!username || !password) {
        showAuthError('Please enter both username and password');
        return;
    }

    authBtn.disabled = true;
    authBtn.textContent = 'Processing...';

    try {
        if (isLoginMode) {
            // ── LOGIN ──────────────────────────────────────────────
            const response = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await response.json();

            if (response.ok) {
                showAuthSuccess(`✓ Welcome back, ${username}!`);
                usernameInput.value = '';
                passwordInput.value = '';
                // Directly go to dashboard — we know login succeeded
                setTimeout(() => showMeetingCard(username), 800);
            } else {
                const errorMsg = Array.isArray(data.detail)
                    ? data.detail.map(e => e.msg).join(', ')
                    : (data.detail || 'Incorrect username or password');
                showAuthError(errorMsg);
            }

        } else {
            // ── REGISTER ───────────────────────────────────────────
            const response = await fetch('/api/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await response.json();

            if (response.ok) {
                // Registration success → switch to login mode with a success message
                isLoginMode = true;
                authTitle.textContent = 'Login';
                authBtn.textContent = 'Login';
                authSwitchText.innerHTML = `Don't have an account? <span style="color: var(--primary);">Register</span>`;
                usernameInput.value = username; // Pre-fill the username
                passwordInput.value = '';
                passwordInput.focus();
                showAuthSuccess(`✓ Account created! Please login with your password.`);
            } else {
                const errorMsg = Array.isArray(data.detail)
                    ? data.detail.map(e => e.msg).join(', ')
                    : (data.detail || 'Registration failed');
                showAuthError(errorMsg);
            }
        }
    } catch (error) {
        showAuthError('Network error: ' + error.message);
    } finally {
        authBtn.disabled = false;
        authBtn.textContent = isLoginMode ? 'Login' : 'Create Account';
    }
});

logoutBtn.addEventListener('click', async () => {
    await fetch('/api/logout', { method: 'POST' });
    showAuthCard();
});


// ── RECORDING LOGIC ──────────────────────────────────────────────────────
function formatTime(sec) {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
}

function startTimer() {
    secondsElapsed = 0;
    timerText.textContent = '00:00';
    timerText.classList.remove('hidden');
    timerInterval = setInterval(() => {
        secondsElapsed++;
        timerText.textContent = formatTime(secondsElapsed);
    }, 1000);
}

function stopTimer() {
    clearInterval(timerInterval);
    timerText.classList.add('hidden');
}

// -- PROGRESS TRACKER STATE --
let currentMeetingId = null;
let backendPollInterval = null;

function setProgressStep(stepId, state) {
    const el = document.getElementById(stepId);
    if (!el) return;
    el.className = `step ${state}`; // state: pending, active, completed, error
}

startBtn.addEventListener('click', async () => {
    let url = meetingUrlInput.value.trim();
    if (!url) {
        alert("Please enter a meeting URL");
        return;
    }
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
        url = 'https://' + url;
    }

    startBtn.disabled = true;
    startBtn.textContent = 'Opening browser...';

    // Show tracker
    document.getElementById('statusIndicator').classList.add('hidden');
    document.getElementById('progressTracker').classList.remove('hidden');
    setProgressStep('stepJoining', 'active');
    
    // Open the browser tab directly from the UI
    window.open(url, '_blank');

    try {
        const response = await fetch('/api/start', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: url })
        });
        
        if (response.ok) {
            startBtn.classList.add('hidden');
            stopBtn.classList.remove('hidden');
            trackLiveBtn.classList.remove('hidden');
            meetingUrlInput.disabled = true;
            startStatusPolling();
        } else {
            const data = await response.json();
            alert(data.detail || 'Failed to start');
            setProgressStep('stepJoining', 'error');
        }
    } catch (error) {
        alert('Network error: ' + error.message);
        setProgressStep('stepJoining', 'error');
    }
    startBtn.disabled = false;
    startBtn.textContent = 'Join Meeting (Auto-Record)';
});

trackLiveBtn.addEventListener('click', () => {
    hideAllViews();
    document.getElementById("meetingDetailsView").classList.remove("hidden");
    document.getElementById("detailsTitle").textContent = "Live Meeting Session";
    document.getElementById("detailsDate").textContent = "Tracking in real-time...";
    document.getElementById("progressTracker").classList.remove("hidden");
    document.getElementById("insightsTabsContainer").classList.add("hidden");
});

stopBtn.addEventListener('click', async () => {
    stopBtn.disabled = true;
    stopBtn.textContent = 'Stopping...';
    try {
        const res = await fetch('/api/stop', { method: 'POST' });
        const data = await res.json();
        handleRecordingStopped(res.ok, data);
    } catch (error) {
        alert('Network error: ' + error.message);
        handleRecordingStopped(false, null);
    }
    stopBtn.disabled = false;
    stopBtn.textContent = 'Stop Meeting';
});

function startStatusPolling() {
    if (statusPollInterval) clearInterval(statusPollInterval);
    statusPollInterval = setInterval(async () => {
        try {
            const res = await fetch('/api/status');
            const data = await res.json();
            
            if (data.is_recording && !isRecordingState) {
                isRecordingState = true;
                startBtn.classList.add('hidden');
                stopBtn.classList.remove('hidden');
                trackLiveBtn.classList.remove('hidden');
                meetingUrlInput.disabled = true;
                setProgressStep('stepJoining', 'completed');
                setProgressStep('stepRecording', 'active');
                startTimer();
            } else if (!data.is_recording && isRecordingState) {
                // Auto-stop occurred, but since the local api/status just says recording stopped,
                // we must manually trigger the stop request to do the upload locally in app.js
                // WAIT: content script hits /api/internal/stop to do upload.
                // So the upload might already be happening in the background!
                // To avoid double-upload, we just fetch recordings to get the newest meeting id,
                // or we shouldn't rely on auto-stop for uploading in app.js if internal_stop did it.
                // Actually, if internal_stop did it, we just tell the user to wait.
                // But wait, we need the meeting_id.
                // Let's just stop polling and show 'Upload Started'
                stopStatusPolling();
                stopTimer();
                isRecordingState = false;
                setProgressStep('stepRecording', 'completed');
                setProgressStep('stepUploading', 'active');
                
                // Fetch latest recordings to find the meeting_id if internal script uploaded it
                setTimeout(pollForMeetingId, 2000);
            }
        } catch (e) {}
    }, 1000);
}

async function pollForMeetingId() {
    try {
        const res = await fetch('/api/recordings');
        if (res.ok) {
            const data = await res.json();
            if (data.meetings && data.meetings.length > 0) {
                // Get the newest meeting
                const newest = data.meetings[0];
                currentMeetingId = newest.id;
                
                openMeetingDetails(currentMeetingId, newest.title, newest.platform, newest.processing_status);
                return;
            }
        }
    } catch (e) {}
    // If not found, try again in 2s
    setTimeout(pollForMeetingId, 2000);
}

function stopStatusPolling() {
    if (statusPollInterval) clearInterval(statusPollInterval);
}

function handleRecordingStopped(success, responseData) {
    stopStatusPolling();
    stopTimer();
    isRecordingState = false;
    trackLiveBtn.classList.add('hidden');
    
    setProgressStep('stepRecording', 'completed');
    
    if (success && responseData && responseData.backend_response) {
        currentMeetingId = responseData.backend_response.meeting_id;
        openMeetingDetails(currentMeetingId, "Meeting Recording", "", "processing");
    } else {
        alert("Upload failed or no audio captured.");
    }
}






// -- SIDEBAR NAVIGATION ---------------------------------------------------
document.querySelectorAll(".nav-links li").forEach(link => {
    link.addEventListener("click", () => {
        document.querySelectorAll(".nav-links li").forEach(l => l.classList.remove("active"));
        link.classList.add("active");
        
        hideAllViews();
        const viewId = link.getAttribute("data-view");
        document.getElementById(viewId).classList.remove("hidden");
        
        if (viewId === "recordingsView") {
            loadRecordings();
        } else if (viewId === "settingsView") {
            loadDevices();
        }
    });
});

// -- RECORDINGS LOGIC -----------------------------------------------------
async function loadRecordings() {
    const list = document.getElementById("recordingsList");
    list.innerHTML = `<div class="empty-state">Loading recordings from cloud...</div>`;
    
    try {
        const response = await fetch("/api/recordings");
        if (response.ok) {
            const data = await response.json();
            const meetings = data.meetings || [];
            
            if (meetings.length === 0) {
                list.innerHTML = `<div class="empty-state">No recordings found in your account.</div>`;
                return;
            }
            
            list.innerHTML = meetings.map(m => {
                const dateObj = new Date(m.created_at);
                const d = dateObj.toLocaleDateString();
                const t = dateObj.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
                const statusHtml = m.audio_path 
                    ? `<div class="status-badge">Recorded</div>` 
                    : `<div class="status-badge" style="background: rgba(0,0,0,0.05); color: var(--text-muted);">${m.status}</div>`;
                
                return `
                <div class="recording-item">
                    <div class="recording-info">
                        <div class="platform-icon">🎥</div>
                        <div class="recording-details">
                            <div class="recording-title">${m.title || 'Meeting Recording'}</div>
                            <div class="recording-date">${d} at ${t} &bull; ${m.platform}</div>
                        </div>
                    </div>
                    <div class="recording-actions">
                        ${statusHtml}
                        <button class="btn-icon" onclick="openMeetingDetails('${m.id}', '${m.title || 'Meeting Recording'}', '${d} at ${t} &bull; ${m.platform}', '${m.processing_status}')" title="View Details" style="background: rgba(79, 70, 229, 0.1); color: var(--primary);">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                        </button>
                        <button class="btn-icon" onclick="deleteRecording('${m.id}')" title="Delete Recording">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"></path><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                        </button>
                    </div>
                </div>
                `;
            }).join('');
        } else {
            list.innerHTML = `<div class="empty-state" style="color: var(--danger);">Failed to load recordings</div>`;
        }
    } catch (error) {
        list.innerHTML = `<div class="empty-state" style="color: var(--danger);">Error: ${error.message}</div>`;
    }
}

async function deleteRecording(meetingId) {
    if (!confirm("Are you sure you want to permanently delete this cloud recording?")) return;
    
    try {
        const res = await fetch(`/api/recordings/${meetingId}`, { method: 'DELETE' });
        if (res.ok) {
            loadRecordings(); // reload table
        } else {
            alert("Failed to delete recording.");
        }
    } catch (e) {
        alert("Error: " + e.message);
    }
}

// -- SETTINGS LOGIC -------------------------------------------------------
async function loadDevices() {
    const speakerSelect = document.getElementById("speakerSelect");
    const micSelect = document.getElementById("micSelect");
    
    speakerSelect.innerHTML = `<option>Loading...</option>`;
    micSelect.innerHTML = `<option>Loading...</option>`;
    
    try {
        const response = await fetch("/api/devices");
        if (response.ok) {
            const data = await response.json();
            
            speakerSelect.innerHTML = data.loopbacks.map(d => 
                `<option value="${d.id}" ${d.id === data.active_loopback ? "selected" : ""}>${d.name}</option>`
            ).join("");
            
            micSelect.innerHTML = data.mics.map(d => 
                `<option value="${d.id}" ${d.id === data.active_mic ? "selected" : ""}>${d.name}</option>`
            ).join("");
        }
    } catch (error) {
        console.error("Failed to load devices", error);
    }
}

document.getElementById("saveSettingsBtn").addEventListener("click", async () => {
    const saveBtn = document.getElementById("saveSettingsBtn");
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";
    
    const payload = {
        loopback_id: document.getElementById("speakerSelect").value,
        mic_id: document.getElementById("micSelect").value
    };
    
    try {
        const response = await fetch("/api/settings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        if (response.ok) {
            const feedback = document.getElementById("settingsFeedback");
            feedback.style.display = "block";
            setTimeout(() => feedback.style.display = "none", 3000);
        }
    } catch (error) {
        alert("Failed to save settings: " + error.message);
    }
    
    saveBtn.disabled = false;
    saveBtn.textContent = "Save Settings";
});

// -- MEETING DETAILS LOGIC ------------------------------------------------
const meetingDetailsView = document.getElementById("meetingDetailsView");
const backToRecordingsBtn = document.getElementById("backToRecordingsBtn");
const insightsTabsContainer = document.getElementById("insightsTabsContainer");
const progressTracker = document.getElementById("progressTracker");

backToRecordingsBtn.addEventListener("click", () => {
    hideAllViews();
    document.getElementById("recordingsView").classList.remove("hidden");
    if (backendPollInterval) clearInterval(backendPollInterval);
});

async function openMeetingDetails(meetingId, title = "Meeting Recording", datePlatform = "", processingStatus = "") {
    hideAllViews();
    authCard.classList.add('hidden');
    meetingDetailsView.classList.remove("hidden");
    
    document.getElementById("detailsTitle").textContent = title;
    document.getElementById("detailsDate").textContent = datePlatform;
    
    if (processingStatus === 'completed') {
        progressTracker.classList.add("hidden");
        insightsTabsContainer.classList.remove("hidden");
        loadInsightsTabs(meetingId);
    } else {
        // Reset view state
        progressTracker.classList.remove("hidden");
        insightsTabsContainer.classList.add("hidden");
        ['stepJoining', 'stepRecording', 'stepUploading', 'stepProcessing', 'stepCompleted'].forEach(id => {
            document.getElementById(id).className = 'step pending';
        });
        
        // Initially assume uploading/processing until we check status
        setProgressStep('stepJoining', 'completed');
        setProgressStep('stepRecording', 'completed');
        setProgressStep('stepUploading', 'completed');
        setProgressStep('stepProcessing', 'active');
        
        checkMeetingDetailsStatus(meetingId);
    }
}

async function checkMeetingDetailsStatus(meetingId) {
    if (backendPollInterval) clearInterval(backendPollInterval);
    
    const fetchStatus = async () => {
        try {
            const res = await fetch(`/api/meetings/${meetingId}/status`);
            if (res.ok) {
                const data = await res.json();
                
                if (data.processing_status === 'completed') {
                    if (backendPollInterval) clearInterval(backendPollInterval);
                    progressTracker.classList.add("hidden");
                    insightsTabsContainer.classList.remove("hidden");
                    loadInsightsTabs(meetingId);
                } else if (data.processing_status === 'failed') {
                    if (backendPollInterval) clearInterval(backendPollInterval);
                    setProgressStep('stepProcessing', 'error');
                } else {
                    // Still processing
                    setProgressStep('stepProcessing', 'active');
                }
            }
        } catch(e) {}
    };
    
    await fetchStatus();
    backendPollInterval = setInterval(fetchStatus, 3000);
}

async function loadInsightsTabs(meetingId) {
    document.getElementById("insightsSummary").innerHTML = "Loading summary...";
    document.getElementById("insightsActionItems").innerHTML = "Loading action items...";
    document.getElementById("insightsDecisions").innerHTML = "Loading decisions...";
    document.getElementById("insightsTranscript").innerHTML = "Loading transcript...";

    try {
        const res = await fetch(`/api/meetings/${meetingId}/insights`);
        if (res.ok) {
            const data = await res.json();
            
            // Summary
            if (data.summary) {
                document.getElementById("insightsSummary").innerHTML = data.summary.executive_summary || data.summary.summary_text || "No summary available.";
            } else {
                document.getElementById("insightsSummary").innerHTML = "No summary available.";
            }
            
            // Action Items
            if (data.action_items && data.action_items.length > 0) {
                document.getElementById("insightsActionItems").innerHTML = 
                    `<ul style="padding-left: 20px;">` + data.action_items.map(item => `
                        <li style="margin-bottom: 12px;">
                            <strong>${item.assignee || 'Unassigned'}:</strong> ${item.description}
                            <div style="font-size: 0.8rem; color: var(--text-muted);">Due: ${item.due_date || 'None'}</div>
                        </li>
                    `).join('') + `</ul>`;
            } else {
                document.getElementById("insightsActionItems").innerHTML = "No action items identified.";
            }
            
            // Decisions
            if (data.decisions && data.decisions.length > 0) {
                document.getElementById("insightsDecisions").innerHTML = 
                    `<ul style="padding-left: 20px;">` + data.decisions.map(item => `
                        <li style="margin-bottom: 8px;">${item.description}</li>
                    `).join('') + `</ul>`;
            } else {
                document.getElementById("insightsDecisions").innerHTML = "No key decisions identified.";
            }
            
            // Transcript
            if (data.transcript && data.transcript.length > 0) {
                document.getElementById("insightsTranscript").innerHTML = data.transcript.map(t => 
                    `[${t.start_seconds}s] <strong>${t.speaker_name || t.speaker_label || 'Speaker'}:</strong> ${t.original_text}`
                ).join('<br><br>');
            } else {
                document.getElementById("insightsTranscript").innerHTML = "No transcript available.";
            }
            
        }
    } catch (e) {
        document.getElementById("insightsSummary").innerHTML = `Error loading insights: ${e.message}`;
    }
}

// Tab Switching Logic
document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
        const targetTab = e.target.getAttribute("data-tab");
        
        // Update buttons
        document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
        e.target.classList.add("active");
        
        // Update panes
        document.querySelectorAll(".tab-pane").forEach(p => p.classList.remove("active"));
        document.getElementById(`tab-${targetTab}`).classList.add("active");
    });
});

