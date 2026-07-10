// ── THEME ──
function setTheme(t, btn) {
  document.body.setAttribute('data-theme', t);
  document.querySelectorAll('.theme-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

// ── NAV ──
function setNav(el) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  el.classList.add('active');
}

// ── CONFIGURATION ──
const CONFIG = {
  API_KEY: "AIzaSyBcwMCyXHqOvBsOBclHDXMW6I2S3W5XBuc",
  MODEL: "gemini-3.1-flash-lite-preview"
};

// ── FILE HANDLING ──
let selectedFile = null;
let currentReport = '';
let cameraStream = null;

const fileInput = document.getElementById('fileInput');
const dropZone = document.getElementById('dropZone');
const previewWrap = document.getElementById('preview-wrap');
const previewImg = document.getElementById('preview-img');
const scanBar = document.getElementById('scan-bar');
const analyzeBtn = document.getElementById('analyzeBtn');
const webcamVid = document.getElementById('webcam-vid');
const snapCanvas = document.getElementById('snap-canvas');

fileInput.addEventListener('change', e => {
  const f = e.target.files[0];
  if (f) setFile(f);
});

dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('dragover'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  const f = e.dataTransfer.files[0];
  if (f && f.type.startsWith('image/')) setFile(f);
});

function setFile(f) {
  selectedFile = f;
  previewImg.src = URL.createObjectURL(f);
  previewWrap.style.display = 'block';
  webcamVid.style.display = 'none';
}

// ── CAMERA ──
async function startCamera() {
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    webcamVid.srcObject = cameraStream;
    webcamVid.style.display = 'block';
    previewWrap.style.display = 'none';
  } catch (e) {
    alert('Camera error: ' + e.message);
  }
}

function capturePhoto() {
  if (!cameraStream) return;
  snapCanvas.width = webcamVid.videoWidth;
  snapCanvas.height = webcamVid.videoHeight;
  snapCanvas.getContext('2d').drawImage(webcamVid, 0, 0);
  snapCanvas.toBlob(blob => {
    selectedFile = blob;
    previewImg.src = URL.createObjectURL(blob);
    previewWrap.style.display = 'block';
    webcamVid.style.display = 'none';
    cameraStream.getTracks().forEach(t => t.stop());
    cameraStream = null;
  }, 'image/jpeg');
}

// ── ANALYSIS ──
const loadingMsgse = [
  '»»»» CALIBRATING SENSORS...',
  '»»»» EXTRACTING BIOMETRIC DATA...',
  '»»»» RUNNING PATHOGEN SCAN...',
  '»»»» CROSS-REFERENCING DATABASE...',
  '»»»» THE DEVELOPER COOKED..'
];

async function runAnalysis() {
  if (!selectedFile) {
    alert('Please upload or capture a plant image first.');
    return;
  }

  analyzeBtn.disabled = true;
  scanBar.style.display = 'block';
  showState('loading');

  let i = 0;
  const interval = setInterval(() => {
    document.getElementById('loading-label').textContent = loadingMsgs[i % loadingMsgs.length];
    i++;
  }, 900);

  try {
    const b64 = await toBase64(selectedFile);

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${CONFIG.MODEL}:generateContent?key=${CONFIG.API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [
            {
              inlineData: {
                mimeType: selectedFile.type || 'image/jpeg',
                data: b64
              }
            },
            {
              text: `You are a senior plant pathologist AI be concise and accurate.  Also avoid the use of mackdown language make it plain but well spaced out  . Analyze this plant image and return ONLY a JSON object with these fields (no markdown, no preamble) note rate the severity out of  10 :\n{\n  "crop": "crop type",\n  "disease": "disease name or Healthy",\n  "description": "brief disease description",\n  "severity": x,\n  "confidence": 87,\n  "causes": "brief causes",\n  "organic_treatment": "organic treatment advice",\n  "pests": "possible pests if any",\n  "pesticides": "recommended pesticides if needed"\n}`
            }
          ]
        }],
        generationConfig: {
          responseMimeType: "application/json"
        }
      })
    });

    const data = await response.json();
    
    if (!response.ok) throw new Error(data.error?.message || 'API Error');

    const raw = data.candidates[0].content.parts[0].text;

    let report;
    try {
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON object found in response.");
      report = JSON.parse(jsonMatch[0]);
    } catch (e) {
      report = null;
      console.error("Parsing failed. Error:", e.message);
      console.log("Full raw AI output:", raw);
    }

    clearInterval(interval);
    scanBar.style.display = 'none';

    if (report) {
      currentReport = JSON.stringify(report);
      renderReport(report);
      addHistoryRow(report);
    } else {
      showError('Could not parse AI response.');
    }

  } catch (err) {
    clearInterval(interval);
    scanBar.style.display = 'none';
    showError(err.message);
  } finally {
    analyzeBtn.disabled = false;
  }
}

function toBase64(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onloadend = () => res(r.result.split(',')[1]);
    r.onerror = () => rej(new Error('Read failed'));
    r.readAsDataURL(file);
  });
}

function showState(s) {
  document.getElementById('diag-empty').style.display = s === 'empty' ? 'flex' : 'none';
  document.getElementById('diag-loading').style.display = s === 'loading' ? 'flex' : 'none';
  document.getElementById('diag-result').style.display = s === 'result' ? 'block' : 'none';
}

function renderReport(r) {
  showState('result');
  const sevClass = r.severity >= 7 ? 'high' : r.severity >= 4 ? 'medium' : '';
  const sevPct = (r.severity / 10) * 100;

  document.getElementById('diag-result').innerHTML = `
    <div style="animation: fadeIn .5s ease">
      <div class="result-field">
        <div class="field-label">Crop</div>
        <div class="field-value">${r.crop}</div>
      </div>
      <div class="result-field">
        <div class="field-label">Disease / Condition</div>
        <div class="field-value">${r.disease}</div>
      </div>
      <div class="result-field">
        <div class="field-label">Description</div>
        <div class="field-value">${r.description}</div>
      </div>
      <div class="result-field">
        <div class="field-label">Severity (${r.severity}/10) &nbsp;|&nbsp; Confidence ${r.confidence}%</div>
        <div class="field-value">
          <div class="severity-bar"><div class="severity-fill ${sevClass}" style="width:${sevPct}%"></div></div>
        </div>
      </div>
      <div class="result-field">
        <div class="field-label">Causes</div>
        <div class="field-value">${r.causes}</div>
      </div>
      <div class="result-field">
        <div class="field-label">Organic Treatment</div>
        <div class="field-value">${r.organic_treatment}</div>
      </div>
      <div class="result-field">
        <div class="field-label">Possible Pests</div>
        <div class="field-value">${r.pests}</div>
      </div>
      <div class="result-field">
        <div class="field-label">Pesticides</div>
        <div class="field-value">${r.pesticides}</div>
      </div>
    </div>
  `;
}

function showError(msg) {
  showState('result');
  document.getElementById('diag-result').innerHTML = `
    <div style="padding:20px;text-align:center;color:var(--danger)">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:32px;margin-bottom:8px"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
      <p style="font-size:.85rem">${msg}</p>
    </div>`;
}

// ── HISTORY ──
let historyData = [];

function addHistoryRow(r) {
  historyData.unshift(r);
  const body = document.getElementById('history-body');
  if (historyData.length === 1) body.innerHTML = '';
  const thumb = previewImg.src;
  const date = new Date().toLocaleDateString();
  const row = document.createElement('tr');
  row.innerHTML = `
    <td><img src="${thumb}" style="width:40px;height:40px;border-radius:6px;object-fit:cover;border:1px solid var(--border)"></td>
    <td style="color:var(--text)">${r.disease}</td>
    <td><span style="color:var(--accent);font-weight:600;font-family:var(--mono)">${r.confidence}%</span></td>
    <td>${date}</td>
    <td><button class="btn-outline" style="padding:4px 10px;font-size:0.72rem">View</button></td>
  `;
  body.prepend(row);
}

// ── CHAT ──
function toggleChat() {
  const w = document.getElementById('chat-window');
  w.style.display = (w.style.display === 'none' || !w.style.display) ? 'flex' : 'none';
}

async function sendChat() {
  const input = document.getElementById('chat-input');
  const text = input.value.trim();
  if (!text) return;

  const msgs = document.getElementById('chat-msgs');
  const uDiv = document.createElement('div');
  uDiv.className = 'msg user';
  uDiv.textContent = text;
  msgs.appendChild(uDiv);
  input.value = '';
  msgs.scrollTop = msgs.scrollHeight;

  const context = currentReport
    ? `Plant scan context: ${currentReport}\n\nUser question: ${text}`
    : `Farming/plant question: ${text}`;

  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${CONFIG.MODEL}:generateContent?key=${CONFIG.API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: `You are a plant pathology assistant. Answer concisely and helpfully also avoid the use of katex like * and #. ${context}`
          }]
        }]
      })
    });

    const data = await res.json();
    
    if (!res.ok) throw new Error(data.error?.message || 'API Error');

    const aiText = data.candidates[0].content.parts[0].text;
    const aDiv = document.createElement('div');
    aDiv.className = 'msg ai';
    aDiv.textContent = aiText;
    msgs.appendChild(aDiv);
    msgs.scrollTop = msgs.scrollHeight;
  } catch (e) {
    const eDiv = document.createElement('div');
    eDiv.className = 'msg ai';
    eDiv.style.color = 'var(--danger)';
    eDiv.textContent = 'Error: ' + e.message;
    msgs.appendChild(eDiv);
  }
}

// Fade in for result
const style = document.createElement('style');
style.textContent = `@keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }`;
document.head.appendChild(style);
