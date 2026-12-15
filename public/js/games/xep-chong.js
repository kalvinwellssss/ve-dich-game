// Xếp chồng tháp: khối gạch chạy qua lại, bấm để thả; phần lệch ra ngoài bị cắt.
import { h } from '../core/dom.js';
import { makeCanvas, roundRect } from '../core/canvas.js';

// 15/12/2026: ải khó giảm khoảng 5% (ải 4: 27 → 26 tầng, ải 5: 30 → 28 tầng)
const P = [
  { goal: 15, speed: 0.42, base: 0.5, miss: 2 },
  { goal: 20, speed: 0.55, base: 0.46, miss: 2 },
  { goal: 24, speed: 0.68, base: 0.42, miss: 3, alt: true },
  { goal: 26, speed: 0.78, base: 0.4, miss: 3, alt: true, accel: true },
  { goal: 28, speed: 0.9, base: 0.36, miss: 3, alt: true, accel: true, vary: true },
];
const PERFECT = 0.012;
const VISIBLE = 12;

export default {
  id: 'xep-chong',
  name: 'Xây tháp',
  icon: '🏗️',
  cat: 'phan-xa',
  limits: [150, 160, 165, 170, 180],
  rules: 'Bấm để thả khối đang chạy xuống tháp. Phần thò ra ngoài sẽ bị cắt.',
  goal: (lv) => `xây ${P[lv - 1].goal} tầng, trượt hẳn thì mất ${P[lv - 1].miss} tầng`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    const cv = makeCanvas(ctx, { aspect: 0.75, pad: 4, reserveH: 40 });
    ctx.stage.replaceChildren(h('div', { class: 'g-wrap' }, cv.frame, h('p', { class: 'g-hint' }, 'Bấm vào khung để thả khối')));
    cv.fit();

    const stack = [{ x: (1 - p.base) / 2, w: p.base }]; // phần tử 0 là nền
    const falling = [];
    let moving = null;
    let cam = 0;
    let lastDrop = 0;
    let flashT = 0;

    const floors = () => stack.length - 1;
    ctx.setGoal(0, p.goal);

    const spawn = () => {
      const top = stack[stack.length - 1];
      const fromRight = p.alt && floors() % 2 === 1;
      let speed = p.speed;
      if (p.accel) speed *= 1 + 0.012 * floors();
      if (p.vary) speed *= ctx.rng.float(0.8, 1.3);
      moving = { x: fromRight ? 1 - top.w : 0, w: top.w, dir: fromRight ? -1 : 1, speed };
    };

    const drop = () => {
      const now = performance.now();
      if (!moving || now - lastDrop < 140) return;
      lastDrop = now;
      const top = stack[stack.length - 1];
      const m = moving;
      const l = Math.max(m.x, top.x);
      const r = Math.min(m.x + m.w, top.x + top.w);
      const overlap = r - l;
      const level = floors() + 1;
      if (overlap <= 0.004) {
        falling.push({ x: m.x, w: m.w, level, y: 0, vy: 0, i: level });
        const lose = Math.min(p.miss, floors());
        stack.splice(stack.length - lose, lose);
        ctx.bad(cv.frame);
        ctx.toast(lose ? `Trượt! Mất ${lose} tầng` : 'Trượt!', 900, 'bad');
        ctx.setGoal(floors(), p.goal);
        spawn();
        return;
      }
      if (Math.abs(m.x - top.x) < PERFECT) {
        stack.push({ x: top.x, w: Math.min(p.base, top.w + 0.008) });
        flashT = now;
        ctx.good(null, 'pop');
      } else {
        stack.push({ x: l, w: overlap });
        if (m.x < l) falling.push({ x: m.x, w: l - m.x, level, y: 0, vy: 0, i: level });
        if (m.x + m.w > r) falling.push({ x: r, w: m.x + m.w - r, level, y: 0, vy: 0, i: level });
        ctx.sound('tap');
      }
      ctx.setGoal(floors(), p.goal);
      if (floors() >= p.goal) {
        moving = null;
        ctx.after(350, () => ctx.win());
        return;
      }
      spawn();
    };

    ctx.listen(cv.frame, 'pointerdown', (e) => {
      e.preventDefault();
      drop();
    });

    const color = (i) => `hsl(${(i * 37 + 18) % 360} 85% 66%)`;
    const draw = (dt, now) => {
      const { g, w: W, h: H } = cv;
      const fh = H / (VISIBLE + 1.5);
      const target = Math.max(0, stack.length - VISIBLE + 3) * fh;
      cam += (target - cam) * Math.min(1, dt / 120);
      if (moving) {
        moving.x += moving.dir * moving.speed * (dt / 1000);
        if (moving.x <= 0) {
          moving.x = 0;
          moving.dir = 1;
        } else if (moving.x + moving.w >= 1) {
          moving.x = 1 - moving.w;
          moving.dir = -1;
        }
      }
      g.clearRect(0, 0, W, H);
      g.fillStyle = '#e9f6ff';
      g.fillRect(0, 0, W, H);
      const yOf = (i) => H - fh * (i + 1) + cam; // đỉnh của tầng i (tầng 0 là nền)
      g.lineWidth = 2.5;
      g.strokeStyle = '#1d1a2f';
      // nền đất (dưới bệ móng)
      const groundY = yOf(0) + fh;
      g.fillStyle = '#c9b48a';
      g.fillRect(0, groundY, W, H - groundY + 2);
      g.beginPath();
      g.moveTo(0, groundY);
      g.lineTo(W, groundY);
      g.stroke();
      // tháp (tầng 0 là bệ móng)
      for (let i = 0; i < stack.length; i++) {
        const b = stack[i];
        const y = yOf(i);
        if (y > H || y < -fh) continue;
        g.fillStyle = i === 0 ? '#9c8660' : color(i);
        roundRect(g, b.x * W, y, b.w * W, fh, 4);
        g.fill();
        g.stroke();
      }
      // mảnh rơi
      for (let k = falling.length - 1; k >= 0; k--) {
        const f = falling[k];
        f.vy += 0.0025 * dt;
        f.y += f.vy * dt;
        const y = yOf(f.level) + f.y;
        if (y > H + 40) {
          falling.splice(k, 1);
          continue;
        }
        g.globalAlpha = 0.85;
        g.fillStyle = color(f.i);
        roundRect(g, f.x * W, y, f.w * W, fh, 4);
        g.fill();
        g.stroke();
        g.globalAlpha = 1;
      }
      // khối đang chạy
      if (moving) {
        const y = yOf(stack.length);
        g.fillStyle = color(stack.length);
        roundRect(g, moving.x * W, y, moving.w * W, fh, 4);
        g.fill();
        g.stroke();
        // vạch dóng cho dễ canh
        const top = stack[stack.length - 1];
        g.setLineDash([5, 5]);
        g.strokeStyle = 'rgba(29,26,47,.35)';
        g.beginPath();
        g.moveTo(top.x * W, y);
        g.lineTo(top.x * W, y + fh);
        g.moveTo((top.x + top.w) * W, y);
        g.lineTo((top.x + top.w) * W, y + fh);
        g.stroke();
        g.setLineDash([]);
        g.strokeStyle = '#1d1a2f';
      }
      if (now - flashT < 300) {
        g.fillStyle = `rgba(255,212,71,${0.35 * (1 - (now - flashT) / 300)})`;
        g.fillRect(0, 0, W, H);
      }
      // số tầng
      g.fillStyle = '#1d1a2f';
      g.font = `800 ${Math.round(fh * 0.9)}px "Baloo 2", system-ui`;
      g.textAlign = 'right';
      g.fillText(String(floors()), W - 12, fh * 1.1);
    };
    spawn();
    ctx.loop(draw);
  },
};
