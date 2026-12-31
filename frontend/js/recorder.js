import { API_URL, FRAME_COUNT, FRAME_INTERVAL_MS } from './config.js';

export async function recordSign({ button, getFrame, signId, signer, onCountdown, onSaved, onError }) {
  button.disabled = true;
  try {
    for (const count of [3, 2, 1]) { onCountdown(`Starting in ${count}…`); await delay(1000); }
    onCountdown('Recording…');
    const frames = [];
    for (let i = 0; i < FRAME_COUNT; i += 1) {
      const frame = getFrame();
      if (!frame) throw new Error('Shoulders not visible, try again');
      frames.push(frame);
      if (i < FRAME_COUNT - 1) await delay(FRAME_INTERVAL_MS);
    }
    const response = await fetch(`${API_URL}/recordings`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sign_id: Number(signId), signer, frames }) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof body.detail === 'string' ? body.detail : 'Could not save this example.');
    onSaved(body.id, false);
  } catch (error) {
    if (error?.name === 'TypeError' && String(error.message).toLowerCase().includes('fetch')) onError('Cannot reach server. Recording was not saved. Start the API and try again.');
    else onError(error.message || 'Could not save this example.');
  } finally { button.disabled = false; }
}
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
