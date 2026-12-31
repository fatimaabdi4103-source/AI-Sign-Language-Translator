import { HAND_MODEL, MEDIAPIPE_VERSION, POSE_MODEL } from './config.js';
import { makeFrame } from './features.js';

const visionBase = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}`;
let stream = null;
let handLandmarker = null;
let poseLandmarker = null;
let animationId = 0;
let lastVideoTime = -1;
let latestFrame = null;

export async function startCamera(video, canvas, onStatus) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access is unavailable. Open this app from localhost in Chrome.');
  stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false });
  video.srcObject = stream;
  await video.play();
  onStatus('Loading hand and pose tracking…');
  const vision = await import(`${visionBase}/vision_bundle.mjs`);
  const fileset = await vision.FilesetResolver.forVisionTasks(`${visionBase}/wasm`);
  [handLandmarker, poseLandmarker] = await Promise.all([
    vision.HandLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: HAND_MODEL, delegate: 'GPU' }, runningMode: 'VIDEO', numHands: 2 }),
    vision.PoseLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: POSE_MODEL, delegate: 'GPU' }, runningMode: 'VIDEO', numPoses: 1 })
  ]);
  if (stream) detect(video, canvas, onStatus);
}

function detect(video, canvas, onStatus) {
  if (!stream || !handLandmarker || !poseLandmarker) return;
  if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    try {
      const timestamp = Math.max(performance.now(), 0);
      const hands = handLandmarker.detectForVideo(video, timestamp);
      const pose = poseLandmarker.detectForVideo(video, timestamp);
      latestFrame = makeFrame(hands, pose, video.videoWidth || 640, video.videoHeight || 480);
      draw(canvas, hands, pose, video.videoWidth || 640, video.videoHeight || 480);
      onStatus(latestFrame ? 'Ready' : 'Shoulders not visible');
    } catch (error) { console.error('Tracking frame failed', error); }
  }
  animationId = requestAnimationFrame(() => detect(video, canvas, onStatus));
}

function draw(canvas, hands, pose, width, height) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const sx = canvas.width / width; const sy = canvas.height / height;
  const dot = (x, y, color, radius = 2.4) => { ctx.beginPath(); ctx.arc(x * sx, y * sy, radius, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); };
  const links = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[17,0]];
  for (const hand of hands.landmarks ?? []) {
    ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(170,232,202,.9)';
    for (const [a, b] of links) { ctx.beginPath(); ctx.moveTo(hand[a].x * sx, hand[a].y * sy); ctx.lineTo(hand[b].x * sx, hand[b].y * sy); ctx.stroke(); }
    for (const p of hand) dot(p.x, p.y, '#e5fff1');
  }
  const body = pose.landmarks?.[0];
  if (body) {
    for (const [a, b] of [[11,12],[11,13],[13,15],[12,14],[14,16]]) {
      const p = body[a], q = body[b]; if (!p || !q) continue;
      ctx.beginPath(); ctx.moveTo(p.x * sx, p.y * sy); ctx.lineTo(q.x * sx, q.y * sy); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(249,201,112,.88)'; ctx.stroke();
    }
    for (const i of [11,12,13,14,15,16]) { const p = body[i]; if (p) dot(p.x,p.y,'#ffe1a4',3); }
  }
}

export function getLatestFrame() { return latestFrame ? [...latestFrame] : null; }

export function stopCamera(video, canvas) {
  cancelAnimationFrame(animationId); animationId = 0;
  stream?.getTracks().forEach(track => track.stop()); stream = null;
  video.srcObject = null; latestFrame = null; lastVideoTime = -1;
  handLandmarker?.close(); poseLandmarker?.close(); handLandmarker = null; poseLandmarker = null;
  canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
}
