import { API_URL, SIGN_LABELS } from './config.js';

const $ = id => document.getElementById(id);
const textLabels = SIGN_LABELS.map(label => label === 'none' ? 'None' : label.split('_').map(word => word[0].toUpperCase() + word.slice(1)).join(' '));

function buildMatrix() {
  const body = $('confusionTable').querySelector('tbody');
  body.innerHTML = `<tr><th>Actual ↓ / Pred. →</th>${textLabels.map(label => `<th>${label}</th>`).join('')}</tr>` + textLabels.map((label, i) => `<tr><th>${label}</th>${textLabels.map((_, j) => `<td id="matrix-${i}-${j}">—</td>`).join('')}</tr>`).join('');
}
function log(message) { $('trainLog').textContent += `\n${message}`; $('trainLog').scrollTop = $('trainLog').scrollHeight; }
function setStatus(message, error = false) { $('trainStatus').textContent = message; $('trainStatus').classList.toggle('error', error); }
async function train() {
  const button = $('trainButton'); button.disabled = true; $('trainLog').textContent = ''; $('progressBar').style.width = '0%'; setStatus('Loading TensorFlow.js…');
  try {
    await import('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js');
    const tf = globalThis.tf; await tf.ready();
    setStatus('Loading approved examples…');
    const response = await fetch(`${API_URL}/recordings/approved`);
    if (!response.ok) throw new Error('Cannot reach the API or load approved recordings.');
    const all = await response.json();
    const rows = all.filter(item => Array.isArray(item.frames) && item.frames.length === 30 && (item.signer === 'S4' || ['S1','S2','S3'].includes(item.signer)));
    const training = rows.filter(item => ['S1','S2','S3'].includes(item.signer));
    const testing = rows.filter(item => item.signer === 'S4');
    if (training.length < 12) throw new Error('At least 12 approved training examples from S1, S2, and S3 are needed.');
    if (!testing.length) throw new Error('Approved S4 examples are needed for held-out evaluation.');
    for (const item of rows) if (item.frames.some(frame => !Array.isArray(frame) || frame.length !== 144 || frame.some(value => !Number.isFinite(value)))) throw new Error(`Recording #${item.id} does not match the 30 × 144 data format.`);
    shuffle(training);
    $('sampleCount').textContent = rows.length;
    const xs = tf.tensor3d(training.map(item => item.frames), [training.length, 30, 144]);
    const ys = tf.oneHot(tf.tensor1d(training.map(item => item.sign_id - 1), 'int32'), 6);
    const testX = tf.tensor3d(testing.map(item => item.frames), [testing.length, 30, 144]);
    const testY = testing.map(item => item.sign_id - 1);
    const model = tf.sequential();
    model.add(tf.layers.lstm({ units: 64, inputShape: [30, 144], returnSequences: false }));
    model.add(tf.layers.dropout({ rate: 0.3 }));
    model.add(tf.layers.dense({ units: 32, activation: 'relu' }));
    model.add(tf.layers.dense({ units: 6, activation: 'softmax' }));
    model.compile({ optimizer: tf.train.adam(0.001), loss: 'categoricalCrossentropy', metrics: ['accuracy'] });
    log(`Training with ${training.length} examples; evaluating on ${testing.length} S4 examples.`);
    await model.fit(xs, ys, { epochs: 50, batchSize: 16, validationSplit: 0.15, callbacks: { onEpochEnd: async (epoch, logs) => { $('progressBar').style.width = `${((epoch + 1) / 50) * 100}%`; log(`Epoch ${epoch + 1}/50 · loss ${logs.loss.toFixed(4)} · accuracy ${(logs.acc ?? logs.accuracy).toFixed(3)}`); } } });
    const predictions = model.predict(testX).arraySync();
    const matrix = Array.from({ length: 6 }, () => Array(6).fill(0)); let correct = 0;
    predictions.forEach((scores, i) => { let guess = 0; for (let j = 1; j < scores.length; j += 1) if (scores[j] > scores[guess]) guess = j; matrix[testY[i]][guess] += 1; if (guess === testY[i]) correct += 1; });
    $('accuracy').textContent = `${Math.round(correct / testing.length * 100)}%`;
    matrix.forEach((row, i) => row.forEach((value, j) => { $(`matrix-${i}-${j}`).textContent = value; }));
    log(`S4 test accuracy: ${(correct / testing.length * 100).toFixed(1)}% (${correct}/${testing.length}).`);
    try { await model.save('downloads://model'); } catch (error) { log(`Model download could not start: ${error.message}`); }
    const labelsBlob = new Blob([JSON.stringify(SIGN_LABELS, null, 2)], { type: 'application/json' });
    const link = document.createElement('a'); link.href = URL.createObjectURL(labelsBlob); link.download = 'labels.json'; link.click(); URL.revokeObjectURL(link.href);
    log('Downloads started for model.json, model.weights.bin, and labels.json. Move all three into backend/model/.');
    setStatus('Training finished. Move the downloaded files into backend/model/.');
    xs.dispose(); ys.dispose(); testX.dispose(); model.dispose();
  } catch (error) { setStatus(error.message || 'Training failed.', true); log(error.message || 'Training failed.'); }
  finally { button.disabled = false; }
}
function shuffle(items) { for (let i = items.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; } }
buildMatrix(); $('trainButton').addEventListener('click', train);
