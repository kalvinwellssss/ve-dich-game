// Nền động trang chủ: emoji của các trò trôi lơ lửng theo 3 lớp xa – gần, xoay nhẹ,
// rê chuột (hoặc cuộn trang) thì các lớp lệch nhau tạo chiều sâu. Phía sau có vài đốm màu
// mờ trôi chậm. Tự đứng yên nếu máy bật "giảm chuyển động".
import { emo } from './emoji.js';

let bg = null;

export function startHomeBg(icons) {
  if (bg) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.createElement('div');
  root.className = 'home-bg';
  root.setAttribute('aria-hidden', 'true');
  for (const c of ['a', 'b', 'c']) {
    const blob = document.createElement('i');
    blob.className = `hb-blob ${c}`;
    root.append(blob);
  }
  document.body.prepend(root);

  const W = () => window.innerWidth;
  const H = () => window.innerHeight;
  const small = W() < 640;
  const count = small ? 16 : 26;
  const DEPTHS = [0.35, 0.6, 1];
  const items = [];
  const pool = [...icons].sort(() => Math.random() - 0.5);
  for (let i = 0; i < count; i++) {
    const d = DEPTHS[i % 3];
    const el = document.createElement('span');
    el.className = `hb-item d${DEPTHS.indexOf(d)}`;
    const size = Math.round((small ? 22 : 28) + d * (small ? 22 : 34));
    el.style.width = el.style.height = `${size}px`;
    el.append(emo(pool[i % pool.length]));
    root.append(el);
    items.push({
      el,
      d,
      size,
      x: Math.random() * W(),
      y: Math.random() * H(),
      vy: -(8 + d * 16) * (0.7 + Math.random() * 0.6),
      sway: 10 + Math.random() * 26,
      swayT: 4 + Math.random() * 5,
      rot: (Math.random() - 0.5) * 30,
      rotAmp: 6 + Math.random() * 10,
      phase: Math.random() * Math.PI * 2,
    });
  }

  // vị trí chuột (−1..1), làm mượt để lớp nền lệch từ từ
  let px = 0, py = 0, tx = 0, ty = 0;
  const onMove = (e) => {
    tx = (e.clientX / W()) * 2 - 1;
    ty = (e.clientY / H()) * 2 - 1;
  };
  window.addEventListener('pointermove', onMove, { passive: true });

  let last = performance.now();
  let raf = 0;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    px += (tx - px) * Math.min(1, dt * 3);
    py += (ty - py) * Math.min(1, dt * 3);
    const sy = window.scrollY;
    const t = now / 1000;
    for (const it of items) {
      if (!reduce) {
        it.y += it.vy * dt;
        if (it.y < -it.size - 20) {
          it.y = H() + it.size + Math.random() * 40;
          it.x = Math.random() * W();
        }
      }
      const sx = reduce ? 0 : Math.sin(t / it.swayT + it.phase) * it.sway;
      const r = it.rot + (reduce ? 0 : Math.sin(t / (it.swayT * 0.8) + it.phase) * it.rotAmp);
      const ox = -px * it.d * 26;
      const oy = -py * it.d * 18 - sy * it.d * 0.18;
      it.el.style.transform = `translate3d(${(it.x + sx + ox).toFixed(1)}px, ${(it.y + oy).toFixed(1)}px, 0) rotate(${r.toFixed(1)}deg)`;
    }
    if (!reduce) raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  bg = {
    stop() {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      root.remove();
    },
  };
}

export function stopHomeBg() {
  bg?.stop();
  bg = null;
}
