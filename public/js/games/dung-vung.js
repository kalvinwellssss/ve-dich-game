// Dừng đúng vùng: kim chạy qua lại, bấm dừng khi kim nằm trong vùng xanh.
import { h } from '../core/dom.js';

// 15/12/2026: ải khó giảm khoảng 5% (ải 5: 16 → 15 lần trúng)
const P = [
  { goal: 10, zone: 0.18, speed: 0.55 },
  { goal: 12, zone: 0.14, speed: 0.75 },
  { goal: 14, zone: 0.11, speed: 0.95, move: true },
  { goal: 15, zone: 0.09, speed: 1.1, move: true, vary: true },
  { goal: 15, zone: 0.075, speed: 1.3, move: true, vary: true, drift: 0.12 },
];

export default {
  id: 'dung-vung',
  name: 'Dừng kim',
  icon: '🎯',
  cat: 'phan-xa',
  limits: [150, 160, 165, 170, 180],
  rules: (lv) => 'Bấm cho kim dừng đúng lúc nó nằm trong vùng xanh.' + (P[lv - 1].move ? ' Trúng xong vùng xanh sẽ đổi chỗ.' : ''),
  goal: (lv) => `trúng ${P[lv - 1].goal} lần, trượt lùi 1`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    let score = 0;
    let x = 0;
    let dir = 1;
    let speed = p.speed;
    let zoneX = 0.5 - p.zone / 2;
    let driftDir = 1;
    let pausedUntil = 0;
    ctx.setGoal(0, p.goal);

    const zone = h('div', { class: 'dv-zone' });
    const needle = h('div', { class: 'dv-needle' });
    const bar = h('div', { class: 'dv-bar' }, zone, needle);
    const tap = h('button', { class: 'choice dv-tap', type: 'button' }, 'DỪNG!');
    const wrap = h('div', { class: 'g-wrap' }, bar, tap, h('p', { class: 'g-hint' }, 'Bấm nút hay bấm thẳng vào thanh đều được'));
    ctx.stage.replaceChildren(wrap);

    const placeZone = () => {
      zone.style.left = `${zoneX * 100}%`;
      zone.style.width = `${p.zone * 100}%`;
    };
    placeZone();

    const add = (d) => {
      score = Math.max(0, score + d);
      ctx.setGoal(score, p.goal);
      if (score >= p.goal) ctx.win();
    };

    const hit = (e) => {
      e.preventDefault();
      const now = performance.now();
      if (now < pausedUntil) return;
      pausedUntil = now + 420;
      if (x >= zoneX && x <= zoneX + p.zone) {
        ctx.good(zone);
        add(1);
        if (p.move) {
          let nx;
          do nx = ctx.rng.float(0.04, 0.96 - p.zone);
          while (Math.abs(nx - zoneX) < 0.15);
          zoneX = nx;
          ctx.after(420, placeZone);
        }
      } else {
        ctx.bad(bar);
        add(-1);
      }
      if (p.vary) speed = p.speed * ctx.rng.float(0.7, 1.4);
    };
    tap.addEventListener('pointerdown', hit);
    bar.addEventListener('pointerdown', hit);

    ctx.loop((dt, now) => {
      if (p.drift) {
        zoneX += driftDir * p.drift * (dt / 1000);
        if (zoneX < 0.02 || zoneX > 0.98 - p.zone) driftDir *= -1;
        zoneX = Math.max(0.02, Math.min(0.98 - p.zone, zoneX));
        placeZone();
      }
      if (now < pausedUntil) return;
      x += dir * speed * (dt / 1000);
      if (x >= 1) {
        x = 1;
        dir = -1;
      } else if (x <= 0) {
        x = 0;
        dir = 1;
      }
      needle.style.transform = `translateX(${x * bar.clientWidth}px)`;
    });
  },
};
