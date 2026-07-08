const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const meetingUrlInput = document.getElementById('meetingUrl');
const statusIndicator = document.getElementById('statusIndicator');
const statusText = document.getElementById('statusText');
const timerText = document.getElementById('timerText');

const authCard = document.getElementById('authCard');
const meetingCard = document.getElementById('meetingCard');
const feedbackCard = document.getElementById('feedbackCard');

const authBtn = document.getElementById('authBtn');
const authSwitchText = document.getElementById('authSwitchText');
const usernameInput = document.getElementById('usernameInput');
const passwordInput = document.getElementById('passwordInput');
const authTitle = document.getElementById('authTitle');
const loggedInUser = document.getElementById('loggedInUser');
const logoutBtn = document.getElementById('logoutBtn');
const resetBtn = document.getElementById('resetBtn');

let timerInterval;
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
    
    // Reset dashboard state
    meetingCard.classList.remove('hidden');
    feedbackCard.classList.add('hidden');
    
    loggedInUser.textContent = `Logged in as: ${username}`;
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
authBtn.addEventListener('click', async () => {
    const username = usernameInput.value.trim();
    const password = passwordInput.value.trim();
    
    if (!username || !password) {
        alert("Please enter both username and password");
        return;
    }

    authBtn.disabled = true;
    authBtn.textContent = isLoginMode ? 'Logging in...' : 'Registering...';

    const endpoint = isLoginMode ? '/api/login' : '/api/register';
    
    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            // Success! 
            usernameInput.value = '';
            passwordInput.value = '';
            checkAuthStatus(); // Reloads auth state and shows meeting card
        } else {
            let errorMsg = 'Authentication failed';
            if (Array.isArray(data.detail)) {
                errorMsg = data.detail.map(e => e.msg).join(', ');
            } else if (data.detail) {
                errorMsg = data.detail;
            }
            alert(errorMsg);
        }
    } catch (error) {
        alert('Network error: ' + error.message);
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

let statusPollInterval;
let isRecordingState = false;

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
            meetingUrlInput.disabled = true;
            statusText.textContent = 'Waiting for you to enter meeting...';
            startStatusPolling();
        } else {
            const data = await response.json();
            alert(data.detail || 'Failed to start');
        }
    } catch (error) {
        alert('Network error: ' + error.message);
    }
    startBtn.disabled = false;
    startBtn.textContent = 'Join Meeting (Auto-Record)';
});

stopBtn.addEventListener('click', async () => {
    stopBtn.disabled = true;
    stopBtn.textContent = 'Stopping...';
    try {
        await fetch('/api/stop', { method: 'POST' });
        handleRecordingStopped(true);
    } catch (error) {
        alert('Network error: ' + error.message);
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
                statusIndicator.classList.add('recording');
                statusText.textContent = 'Recording meeting...';
                startTimer();
            } else if (!data.is_recording && isRecordingState) {
                // Auto-stop occurred
                handleRecordingStopped(true);
            }
        } catch (e) {}
    }, 1000);
}

function stopStatusPolling() {
    if (statusPollInterval) clearInterval(statusPollInterval);
}

function handleRecordingStopped(success) {
    stopStatusPolling();
    stopTimer();
    isRecordingState = false;
    statusIndicator.classList.remove('recording');
    
    meetingCard.classList.add('hidden');
    feedbackCard.classList.remove('hidden');
    
    if (success) {
        document.getElementById('feedbackTitle').textContent = 'Upload Successful';
        document.getElementById('feedbackMessage').textContent = 'Meeting ended. Audio has been securely saved under your account.';
        document.querySelector('.feedback-icon').className = 'feedback-icon success';
        document.querySelector('.feedback-icon').textContent = '✓';
    } else {
        document.getElementById('feedbackTitle').textContent = 'Upload Failed';
        document.getElementById('feedbackMessage').textContent = 'An error occurred during upload.';
        document.querySelector('.feedback-icon').className = 'feedback-icon error';
        document.querySelector('.feedback-icon').textContent = '✕';
    }
}

resetBtn.addEventListener('click', () => {
    checkAuthStatus();
    statusText.textContent = 'Ready for meetings';
});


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

