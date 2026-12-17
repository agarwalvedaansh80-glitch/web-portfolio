// Where the watch sits on screen, shared by the 3D scene, the still image and the copy.
const NAV = 72;

export function watchLayout(w, h) {
  const aspect = w / h;
  if (aspect < 1) {
    // portrait: watch above the copy card
    const size = Math.min(0.84 * w, 0.4 * h);
    return { mode: 'portrait', cx: 0.5, cy: (NAV + 56 + size / 2) / h, size };
  }
  if (h < 520) {
    const size = 0.74 * h;
    return { mode: 'short', cx: 0.72, cy: 0.54, size };
  }
  if (aspect < 1.45) return { mode: 'land', cx: 0.68, cy: 0.52, size: Math.min(0.56 * h, 0.5 * w) };
  return { mode: 'land', cx: 0.66, cy: 0.52, size: Math.min(0.66 * h, 0.44 * w) };
}

export function applyLayoutVars(root, w, h) {
  const L = watchLayout(w, h);
  root.style.setProperty('--rx', (L.cx * 100).toFixed(2) + '%');
  root.style.setProperty('--ry', (L.cy * 100).toFixed(2) + '%');
  root.style.setProperty('--rs', Math.round(L.size) + 'px');
  // bottom of the watch case on screen: copy cards on tall screens settle just below it
  root.style.setProperty('--wb', Math.round(L.cy * h + L.size * 0.4 + 12) + 'px');
  return L;
}
