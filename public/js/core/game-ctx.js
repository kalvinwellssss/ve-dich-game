// "Bộ đồ nghề" khung game đưa cho mỗi trò khi bắt đầu 1 ải.
// Mọi bộ hẹn giờ, vòng lặp, sự kiện đăng ký qua ctx đều tự huỷ khi ải kết thúc.
import * as sound from './sound.js';
import { h, flash } from './dom.js';
import { stars } from './celebrate.js';

// âm thanh báo đúng: kèm chùm sao
const GOOD_SOUNDS = new Set(['good', 'match', 'pop', 'snap', 'roundClear']);

export function createCtx({ stage, level, rng, hud, onWin }) {
  const cleanups = [];
  const resizeFns = [];
  let alive = true;
  let lastSize = { w: 0, h: 0 };

  const size = () => ({ w: stage.clientWidth, h: stage.clientHeight });
  // nhớ chỗ vừa bấm để bung sao đúng chỗ khi trò báo "đúng" mà không chỉ ra ô nào
  let lastTap = null;
  const onTap = (e) => (lastTap = { x: e.clientX, y: e.clientY, t: performance.now() });
  stage.addEventListener('pointerdown', onTap, true);
  const ro = new ResizeObserver(() => {
    const s = size();
    if (s.w === lastSize.w && s.h === lastSize.h) return;
    lastSize = s;
    for (const f of resizeFns) f(s);
  });
  ro.observe(stage);

  const ctx = {
    level, // 1..5
    rng,
    stage,
    get alive() {
      return alive;
    },
    size,
    onResize(fn) {
      resizeFns.push(fn);
    },
    // Ô vuông lớn nhất để xếp cols × rows ô vào khung (trừ phần chừa ra)
    cell(cols, rows, { gap = 6, max = 110, min = 14, padW = 0, padH = 0 } = {}) {
      const { w, h: hh } = size();
      const cw = (w - padW - gap * (cols - 1)) / cols;
      const ch = (hh - padH - gap * (rows - 1)) / rows;
      return Math.max(min, Math.floor(Math.min(cw, ch, max)));
    },
    setGoal(done, total) {
      hud.goal(done, total);
    },
    setInfo(text) {
      hud.info(text);
    },
    sound(name) {
      if (!alive) return;
      sound.play(name);
      if (GOOD_SOUNDS.has(name)) ctx.sparkle(null, name === 'roundClear' ? 12 : 7);
    },
    // chùm sao nhỏ bung ra ở ô vừa đúng (không có ô thì ở chỗ vừa bấm)
    sparkle(el, n = 7) {
      if (!alive) return;
      const r = el?.getBoundingClientRect?.();
      if (r && r.width) stars(r.left + r.width / 2, r.top + r.height / 2, n);
      else if (lastTap && performance.now() - lastTap.t < 1500) stars(lastTap.x, lastTap.y, n);
    },
    good(el, name = 'good') {
      if (!alive) return;
      sound.play(name);
      sound.buzz(8);
      if (el) flash(el, 'is-good');
      ctx.sparkle(el, name === 'roundClear' ? 12 : 7);
    },
    bad(el) {
      if (!alive) return;
      sound.play('bad');
      sound.buzz(35);
      if (el) flash(el, 'is-bad', 420);
    },
    // Chữ nổi giữa khung chơi rồi tự tắt
    toast(text, ms = 1100, cls = '') {
      if (!alive) return;
      const t = h('div', { class: `stage-toast ${cls}` }, text);
      stage.append(t);
      setTimeout(() => t.remove(), ms);
    },
    after(ms, fn) {
      const id = setTimeout(() => alive && fn(), ms);
      cleanups.push(() => clearTimeout(id));
      return id;
    },
    every(ms, fn) {
      const id = setInterval(() => alive && fn(), ms);
      cleanups.push(() => clearInterval(id));
      return id;
    },
    // Vòng lặp theo khung hình: fn(dt, now). Trả về false để dừng.
    loop(fn) {
      let last = performance.now();
      let id = 0;
      let stopped = false;
      const tick = (now) => {
        if (!alive || stopped) return;
        const dt = Math.min(50, now - last);
        last = now;
        if (fn(dt, now) === false) return;
        id = requestAnimationFrame(tick);
      };
      id = requestAnimationFrame(tick);
      const stop = () => {
        stopped = true;
        cancelAnimationFrame(id);
      };
      cleanups.push(stop);
      return stop;
    },
    listen(target, type, fn, opts) {
      target.addEventListener(type, fn, opts);
      cleanups.push(() => target.removeEventListener(type, fn, opts));
    },
    onCleanup(fn) {
      cleanups.push(fn);
    },
    win() {
      if (!alive) return;
      onWin();
    },
    dispose() {
      if (!alive) return;
      alive = false;
      ro.disconnect();
      stage.removeEventListener('pointerdown', onTap, true);
      for (const f of cleanups) {
        try {
          f();
        } catch {
          /* bỏ qua */
        }
      }
      stage.replaceChildren();
    },
  };
  return ctx;
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const board = (stage) => [...stage.children].find((c) => !c.classList.contains('stage-toast'));
function swapOut(stage) {
  const b = board(stage);
  if (!b?.animate) return;
  b.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: calm() ? 'none' : 'translateY(-8px) scale(0.96)' }], {
    id: 'swap-out',
    duration: 180,
    easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
    fill: 'forwards',
  });
}
function swapIn(stage) {
  // Mê cung, Một nét, Nối màu dùng lại khung cũ cho bàn sau: phải gỡ hiệu ứng mờ dần,
  // nếu không khung giữ nguyên độ mờ 0 và bàn mới bị tàng hình
  for (const el of stage.querySelectorAll('*')) for (const a of el.getAnimations?.() ?? []) if (a.id === 'swap-out') a.cancel();
  const b = board(stage);
  if (!b?.animate) return;
  b.animate([{ opacity: 0, transform: calm() ? 'none' : 'translateY(10px) scale(0.97)' }, { opacity: 1, transform: 'none' }], {
    duration: 300,
    easing: 'cubic-bezier(0.34, 1.45, 0.64, 1)',
  });
}

// Chia 1 ải thành nhiều bàn nhỏ: chạy make(i) cho từng bàn, xong bàn cuối thì thắng.
// make(i, done) phải gọi done() khi xong bàn i.
export function rounds(ctx, count, make) {
  let i = 0;
  const next = () => {
    if (!ctx.alive) return;
    if (i >= count) return ctx.win();
    if (count > 1) ctx.setInfo(`Bàn ${i + 1}/${count}`);
    const idx = i++;
    make(idx, () => {
      if (!ctx.alive) return;
      if (i < count) {
        ctx.sound('stage');
        ctx.toast(`Xong bàn ${idx + 1}`, 900);
        // bàn cũ thu nhỏ mờ đi, bàn mới bật vào
        ctx.after(520, () => swapOut(ctx.stage));
        ctx.after(700, () => {
          next();
          swapIn(ctx.stage);
        });
      } else next();
    });
  };
  next();
}
