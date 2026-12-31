import { API_URL, SIGN_LABELS, SUBTITLE_TEXT } from './config.js';
import { getLatestFrame, startCamera, stopCamera } from './camera.js';
import { loadModel, pushFrame, resetPredictionBuffer } from './predictor.js';
import { recordSign } from './recorder.js';

const $ = (id) => document.getElementById(id);
const video = $('cameraVideo'); const canvas = $('overlayCanvas');
const startButton = $('startCamera'); const stopButton = $('stopCamera');
const statusText = $('statusText'); const statusIndicator = $('statusIndicator');
let captions = []; let savedCount = 0; let recording = false; let modelReady = false;

function setStatus(message) {
  statusText.textContent = message;
  statusIndicator.classList.toggle('is-warning', /not visible|loading/i.test(message));
  statusIndicator.classList.toggle('is-error', /denied|cannot reach|error/i.test(message));
}

function renderCaptions() {
  const host = $('captionDisplay');
  $('captionCount').textContent = `${captions.length} / 5`;
  if (!captions.length) {
    host.innerHTML = '<div class="caption-placeholder"><span class="quote-mark">“</span><p>Your subtitles will show up here as you sign.</p></div>';
    $('captionHint').textContent = modelReady ? 'Waiting for a sign' : 'Train a model to enable live captions';
    return;
  }
  host.innerHTML = `<div class="caption-list">${captions.map((item, i) => `<div class="caption-line ${i === captions.length - 1 ? 'newest' : ''}">${escapeHtml(item)}</div>`).join('')}</div>`;
  $('captionHint').textContent = 'Sign recognized';
}

function escapeHtml(value) { return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]); }

function acceptSign(sign) { captions = [...captions, sign.text].slice(-5); renderCaptions(); }

async function start() {
  startButton.disabled = true; setStatus('Loading camera…');
  try {
    await startCamera(video, canvas, setStatus);
    video.classList.add('is-visible'); $('cameraEmpty').classList.add('is-hidden'); $('videoStage').classList.add('has-video');
    $('cameraBadge').classList.add('is-live'); $('cameraBadgeText').textContent = 'Camera on';
    startButton.disabled = true; stopButton.disabled = false;
    $('captionHint').textContent = modelReady ? 'Waiting for a sign' : 'Train a model to enable live captions';
    window.requestAnimationFrame(captureLoop);
    setStatus(modelReady ? 'Ready' : 'Model not trained yet');
  } catch (error) {
    const denied = error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError';
    setStatus(denied ? 'Camera permission denied' : 'Cannot reach server');
    startButton.disabled = false;
  }
}

async function captureLoop() {
  if (video.srcObject) {
    if (!recording) await pushFrame(getLatestFrame(), acceptSign);
    window.requestAnimationFrame(captureLoop);
  }
}

function stop() {
  stopCamera(video, canvas); video.classList.remove('is-visible'); $('cameraEmpty').classList.remove('is-hidden'); $('videoStage').classList.remove('has-video');
  $('cameraBadge').classList.remove('is-live'); $('cameraBadgeText').textContent = 'Camera off';
  startButton.disabled = false; stopButton.disabled = true; resetPredictionBuffer(); setStatus('Ready');
}

async function loadSigns() {
  try {
    const response = await fetch(`${API_URL}/signs`); if (!response.ok) throw new Error('API unavailable');
    const signs = await response.json(); const select = $('signSelect');
    select.replaceChildren(...signs.filter(sign => sign.name !== 'none').map(sign => { const option = document.createElement('option'); option.value = sign.id; option.textContent = titleCase(sign.name); return option; }));
  } catch { /* The vision-defined six sign options remain available while the API is offline. */ }
}
function titleCase(label) { return label.split('_').map(word => word[0].toUpperCase() + word.slice(1)).join(' '); }

startButton.addEventListener('click', start); stopButton.addEventListener('click', stop);
$('clearCaptions').addEventListener('click', () => { captions = []; renderCaptions(); });
$('recordButton').addEventListener('click', async () => {
  if (!video.srcObject) { $('recordFeedback').className = 'record-feedback is-error'; $('recordFeedback').textContent = 'Start the camera before recording.'; return; }
  recording = true; $('recordFeedback').className = 'record-feedback';
  await recordSign({ button: $('recordButton'), getFrame: getLatestFrame, signId: $('signSelect').value, signer: $('signerSelect').value,
    onCountdown: text => { $('recordButton').querySelector('span').textContent = text; },
    onSaved: id => { savedCount += 1; $('savedCount').textContent = savedCount; $('recordFeedback').className = 'record-feedback'; $('recordFeedback').textContent = `Saved example #${id}.`; },
    onError: message => { $('recordFeedback').className = 'record-feedback is-error'; $('recordFeedback').textContent = message; }
  });
  $('recordButton').querySelector('span').textContent = 'Record example'; recording = false; resetPredictionBuffer();
});

renderCaptions(); loadSigns();
loadModel(message => {
  modelReady = message === 'Ready';
  if (!video.srcObject) setStatus(modelReady ? 'Ready' : 'Model not trained yet');
  if (modelReady && video.srcObject) $('captionHint').textContent = 'Waiting for a sign';
  else if (!modelReady) $('captionHint').textContent = 'Train a model to enable live captions';
});

window.addEventListener('beforeunload', () => { if (video.srcObject) stop(); });
