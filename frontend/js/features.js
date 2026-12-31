const point3 = (p) => [p.x, p.y, p.z];

export function makeFrame(handResult, poseResult, width, height) {
  const pose = poseResult?.landmarks?.[0];
  const leftShoulder = pose?.[11];
  const rightShoulder = pose?.[12];
  if (!leftShoulder || !rightShoulder || (leftShoulder.visibility ?? 1) < 0.5 || (rightShoulder.visibility ?? 1) < 0.5) return null;
  const shoulderDistance = Math.hypot((leftShoulder.x - rightShoulder.x) * width, (leftShoulder.y - rightShoulder.y) * height);
  if (!Number.isFinite(shoulderDistance) || shoulderDistance < 1) return null;
  const centerX = (leftShoulder.x + rightShoulder.x) * width / 2;
  const centerY = (leftShoulder.y + rightShoulder.y) * height / 2;
  const out = [];
  const hands = handResult?.landmarks ?? [];
  const handedness = handResult?.handedness ?? [];
  const chosen = { Left: null, Right: null };
  for (let i = 0; i < hands.length; i += 1) {
    const label = handedness[i]?.[0]?.categoryName;
    if (label !== 'Left' && label !== 'Right') continue;
    const score = handedness[i]?.[0]?.score ?? 0;
    if (!chosen[label] || score > chosen[label].score) chosen[label] = { points: hands[i], score };
  }
  for (const label of ['Left', 'Right']) {
    const points = chosen[label]?.points;
    if (!points) { out.push(...Array(63).fill(0)); continue; }
    for (const p of points.slice(0, 21)) {
      const [x, y, z] = point3(p);
      out.push(Number(((x * width - centerX) / shoulderDistance).toFixed(5)));
      out.push(Number(((y * height - centerY) / shoulderDistance).toFixed(5)));
      out.push(Number((z * width / shoulderDistance).toFixed(5)));
    }
  }
  for (const index of [11, 12, 13, 14, 15, 16]) {
    const p = pose[index];
    if (!p) return null;
    out.push(Number(((p.x * width - centerX) / shoulderDistance).toFixed(5)));
    out.push(Number(((p.y * height - centerY) / shoulderDistance).toFixed(5)));
    out.push(Number((p.z * width / shoulderDistance).toFixed(5)));
  }
  return out.length === 144 && out.every(Number.isFinite) ? out : null;
}
