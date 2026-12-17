// Where the piano sits on screen, shared by the 3D scene and the still image.
const NAV = 64;

export function stageRect(w, h) {
  const pad = Math.max(16, Math.min(88, w * 0.05));
  if (w / h < 1) {
    // portrait: piano above the copy card
    const top = NAV + 70, bottom = h * 0.6;
    return { x: 12, y: top, w: w - 24, h: Math.max(140, bottom - top), mode: 'portrait' };
  }
  if (h < 520) {
    const left = Math.min(w * 0.5, pad + 320);
    return { x: left, y: NAV, w: w - left - pad, h: h - NAV - 20, mode: 'short' };
  }
  const left = Math.min(w * 0.42, pad + 430);
  return { x: left, y: NAV + 30, w: w - left - pad * 0.6, h: h - NAV - 130, mode: 'land' };
}

export function applyLayoutVars(root, w, h) {
  const r = stageRect(w, h);
  root.style.setProperty('--rx', ((r.x + r.w / 2) / w * 100).toFixed(2) + '%');
  root.style.setProperty('--ry', ((r.y + r.h / 2) / h * 100).toFixed(2) + '%');
  // the still photograph is never drawn wider than about 1.1x its own width
  root.style.setProperty('--rw', Math.round(Math.min(r.w, (r.h * 16) / 9, 1320)) + 'px');
  return r;
}
