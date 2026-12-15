// Nhớ ô sáng: vài ô sáng lên rồi tắt, bấm lại đúng những ô đó.
import { h } from '../core/dom.js';

const P = [
  { n: 4, from: 3, to: 6, goal: 8, show: 1300 },
  { n: 5, from: 4, to: 8, goal: 9, show: 1500 },
  { n: 5, from: 5, to: 10, goal: 10, show: 1600 },
  // ải 4–5 đã giảm độ khó (15/12/2026): bớt 1 bàn, bàn khó nhất bớt 1 ô, chỉ xoay 1/4 vòng, không lật gương
  { n: 6, from: 6, to: 10, goal: 9, show: 1700, rotate: true },
  { n: 6, from: 7, to: 12, goal: 11, show: 1700, rotate: true },
];

export default {
  id: 'nho-o-sang',
  name: 'Nhớ ô sáng',
  icon: '💡',
  cat: 'tri-nho',
  limits: [150, 180, 210, 240, 270],
  rules: (lv) => 'Nhớ các ô vừa sáng rồi bấm lại đúng các ô đó.' + (P[lv - 1].rotate ? ' Đèn tắt xong bàn sẽ xoay 1/4 vòng.' : ''),
  goal: (lv) => `qua ${P[lv - 1].goal} bàn, nhầm 1 ô là đổi bàn khác`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    const N = p.n * p.n;
    let cleared = 0;
    let phase = 'show';
    let lit = new Set();
    let hit = new Set();
    ctx.setGoal(0, p.goal);

    const grid = h('div', { class: 'g-grid os-grid', style: { '--cols': p.n } });
    const msg = h('p', { class: 'g-hint os-msg' }, 'Nhìn kỹ…');
    const holder = h('div', { class: 'os-holder' }, grid);
    ctx.stage.replaceChildren(h('div', { class: 'g-wrap' }, msg, holder));
    const fit = () => {
      grid.style.setProperty('--cell', `${ctx.cell(p.n, p.n, { gap: 8, max: 92, padH: 90, padW: 20 })}px`);
      grid.style.setProperty('--gap', '8px');
    };
    fit();
    ctx.onResize(fit);

    const cells = Array.from({ length: N }, (_, i) => {
      const el = h('button', { class: 'os-cell', type: 'button' });
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        tap(i, el);
      });
      return el;
    });
    grid.replaceChildren(...cells);

    const count = () => Math.round(p.from + ((p.to - p.from) * cleared) / Math.max(1, p.goal - 1));

    const start = () => {
      phase = 'show';
      hit = new Set();
      lit = new Set(ctx.rng.sample([...Array(N).keys()], count()));
      grid.style.transition = 'none';
      grid.style.transform = 'rotate(0deg)';
      cells.forEach((c, i) => {
        c.className = `os-cell${lit.has(i) ? ' lit' : ''}`;
      });
      msg.textContent = `Nhìn kỹ ${lit.size} ô…`;
      ctx.sound('tick');
      ctx.after(p.show + lit.size * 90, () => {
        cells.forEach((c) => c.classList.remove('lit'));
        if (p.rotate) {
          // chỉ xoay 1/4 vòng sang trái hoặc phải, không xoay ngược đầu, không lật gương
          const tf = `rotate(${ctx.rng.pick([90, -90])}deg)`;
          ctx.after(200, () => {
            grid.style.transition = 'transform .6s cubic-bezier(.3,.7,.3,1)';
            grid.style.transform = tf;
            ctx.sound('rotate');
            ctx.after(650, ready);
          });
        } else ready();
      });
    };
    const ready = () => {
      phase = 'answer';
      msg.textContent = `Bấm lại ${lit.size} ô vừa sáng`;
    };

    const tap = (i, el) => {
      if (phase !== 'answer' || hit.has(i)) return;
      if (lit.has(i)) {
        hit.add(i);
        el.classList.add('ok');
        ctx.sound('tap');
        if (hit.size === lit.size) {
          phase = 'wait';
          cleared++;
          ctx.setGoal(cleared, p.goal);
          ctx.good(grid, 'good');
          if (cleared >= p.goal) return ctx.after(350, () => ctx.win());
          ctx.after(700, start);
        }
      } else {
        phase = 'wait';
        el.classList.add('wrong');
        ctx.bad(el);
        cells.forEach((c, k) => lit.has(k) && !hit.has(k) && c.classList.add('miss'));
        msg.textContent = 'Nhầm rồi, làm bàn khác';
        ctx.after(1300, start);
      }
    };

    ctx.after(500, start);
  },
};
