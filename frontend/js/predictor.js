import { API_URL, CONFIDENCE_THRESHOLD, FRAME_COUNT, SIGN_LABELS, SUBTITLE_TEXT } from './config.js';

let model = null;
let buffer = [];
let predictionsSinceCheck = 0;
let previousLabel = null;
let lastAccepted = null;
let busy = false;

export async function loadModel(onStatus = () => {}) {
  try {
    await import('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js');
    const tf = globalThis.tf;
    if (!tf) throw new Error('TensorFlow.js did not load.');
    await tf.ready();
    model = await tf.loadLayersModel(`${API_URL}/model/model.json`);
    const labelsResponse = await fetch(`${API_URL}/model/labels.json`);
    if (!labelsResponse.ok) throw new Error('Model labels are not available.');
    const labels = await labelsResponse.json();
    if (!Array.isArray(labels) || labels.length !== 6) throw new Error('Model labels are invalid.');
    onStatus('Ready');
    return true;
  } catch (error) {
    model = null;
    onStatus(error?.message?.includes('fetch') || error?.message?.includes('Failed') ? 'Model not trained yet' : 'Model not trained yet');
    return false;
  }
}

export async function pushFrame(frame, onAccept) {
  if (!frame) { buffer = []; predictionsSinceCheck = 0; previousLabel = null; return; }
  buffer.push(frame);
  if (buffer.length > FRAME_COUNT) buffer.shift();
  if (!model || buffer.length < FRAME_COUNT || busy) return;
  predictionsSinceCheck += 1;
  if (predictionsSinceCheck < 5) return;
  predictionsSinceCheck = 0;
  busy = true;
  try {
    const tf = globalThis.tf;
    const input = tf.tensor3d([buffer], [1, FRAME_COUNT, 144]);
    const result = tf.tidy(() => model.predict(input).dataSync());
    input.dispose();
    let index = 0;
    for (let i = 1; i < result.length; i += 1) if (result[i] > result[index]) index = i;
    const label = SIGN_LABELS[index];
    const confidence = result[index];
    if (label === 'none' || confidence < CONFIDENCE_THRESHOLD) {
      if (label === 'none') lastAccepted = null;
      previousLabel = label;
      return;
    }
    if (previousLabel === label && label !== lastAccepted) {
      lastAccepted = label;
      onAccept({ label, text: SUBTITLE_TEXT[label] ?? label, confidence });
    }
    previousLabel = label;
  } catch (error) { console.error('Prediction failed', error); }
  finally { busy = false; }
}

export function resetPredictionBuffer() { buffer = []; predictionsSinceCheck = 0; previousLabel = null; lastAccepted = null; }
