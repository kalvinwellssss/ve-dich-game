// Khung canvas tự co giãn theo khung chơi, nét sắc trên màn hình retina.
import { h } from './dom.js';

// aspect = rộng / cao (null = lấp đầy). pad = chừa lề (px). reserveH = chừa chiều cao cho phần khác.
export function makeCanvas(ctx, { aspect = null, pad = 8, reserveH = 0, max = 1400 } = {}) {
  const canvas = h('canvas');
  const frame = h('div', { class: 'g-canvas' }, canvas);
  const g = canvas.getContext('2d');
  const s = { canvas, frame, g, w: 0, h: 0, dpr: 1, onfit: null };
  s.fit = () => {
    const { w, h: hh } = ctx.size();
    let cw = Math.max(120, w - pad * 2 - 6);
    let ch = Math.max(120, hh - pad * 2 - reserveH - 6);
    if (aspect) {
      if (cw / ch > aspect) cw = ch * aspect;
      else ch = cw / aspect;
    }
    cw = Math.floor(Math.min(cw, max));
    ch = Math.floor(aspect ? cw / aspect : Math.min(ch, max));
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    canvas.style.width = `${cw}px`;
    canvas.style.height = `${ch}px`;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    Object.assign(s, { w: cw, h: ch, dpr });
    s.onfit?.();
  };
  ctx.onResize(() => s.fit());
  s.fit();
  return s;
}

export function pointerPos(canvas, e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

export function roundRect(g, x, y, w, hh, r) {
  g.beginPath();
  g.roundRect ? g.roundRect(x, y, w, hh, r) : g.rect(x, y, w, hh);
}

// Ảnh emoji để vẽ lên canvas
const imgCache = new Map();
export function emojiImage(url) {
  if (!imgCache.has(url)) {
    const im = new Image();
    im.src = url;
    imgCache.set(url, im);
  }
  return imgCache.get(url);
}
