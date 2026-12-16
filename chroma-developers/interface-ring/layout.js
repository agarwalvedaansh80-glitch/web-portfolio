// Where the ring sits on screen, shared by the 3D scene and the still image.
export function ringLayout(w, h) {
  const aspect = w / h;
  if (aspect < 1) return { mode: 'portrait', cx: 0.5, cy: h < 700 ? 0.27 : 0.29, size: Math.min(0.74 * w, 0.42 * h) };
  if (h < 500) return { mode: 'short', cx: 0.75, cy: 0.54, size: 0.66 * h };
  if (aspect < 1.45) return { mode: 'land', cx: 0.7, cy: 0.5, size: Math.min(0.5 * h, 0.44 * w) };
  return { mode: 'land', cx: 0.69, cy: 0.5, size: Math.min(0.62 * h, 0.4 * w) };
}

export function applyLayoutVars(root, w, h) {
  const L = ringLayout(w, h);
  root.style.setProperty('--rx', (L.cx * 100).toFixed(2) + '%');
  root.style.setProperty('--ry', (L.cy * 100).toFixed(2) + '%');
  root.style.setProperty('--rs', Math.round(L.size) + 'px');
  return L;
}
