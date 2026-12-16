// Where the ring sits on screen, shared by the 3D scene, the still image and the copy spacing.
const NAV = 74; // nav bar plus breathing room

export function ringLayout(w, h) {
  const aspect = w / h;
  if (aspect < 1) {
    const size = Math.min(0.74 * w, (h < 700 ? 0.36 : 0.38) * h);
    return { mode: 'portrait', cx: 0.5, cy: (NAV + size / 2) / h, size };
  }
  if (h < 520) {
    const size = 0.6 * h;
    return { mode: 'short', cx: 0.76, cy: Math.max(0.56, (NAV - 6 + size / 2) / h), size };
  }
  if (aspect < 1.45) return { mode: 'land', cx: 0.72, cy: 0.52, size: Math.min(0.46 * h, 0.4 * w) };
  return { mode: 'land', cx: 0.69, cy: 0.5, size: Math.min(0.62 * h, 0.4 * w) };
}

export function applyLayoutVars(root, w, h) {
  const L = ringLayout(w, h);
  root.style.setProperty('--rx', (L.cx * 100).toFixed(2) + '%');
  root.style.setProperty('--ry', (L.cy * 100).toFixed(2) + '%');
  root.style.setProperty('--rs', Math.round(L.size) + 'px');
  root.style.setProperty('--rb', Math.round(L.cy * h + L.size / 2) + 'px');
  root.style.setProperty('--rl', Math.round(L.cx * w - L.size / 2) + 'px');
  return L;
}
