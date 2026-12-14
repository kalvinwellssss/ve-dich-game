// Emoji lạc loài: cả bảng giống nhau, chỉ 1 emoji khác. Tìm và chạm vào nó.
import { h } from '../core/dom.js';
import { emo, LOOKALIKE } from '../core/emoji.js';

const P = [
  { from: 4, to: 5, goal: 12, tiers: ['easy'], jitter: 0 },
  { from: 5, to: 6, goal: 14, tiers: ['easy', 'mid'], jitter: 0 },
  { from: 6, to: 7, goal: 15, tiers: ['mid'], jitter: 0 },
  { from: 7, to: 8, goal: 16, tiers: ['mid', 'hard'], jitter: 22 },
  { from: 8, to: 9, goal: 18, tiers: ['hard'], jitter: 40, size: true },
];

export default {
  id: 'emoji-lac-loai',
  name: 'Lạc loài',
  icon: '🔍',
  cat: 'quan-sat',
  limits: [100, 130, 160, 190, 220],
  rules: (lv) => 'Cả bàn có đúng 1 emoji khác. Tìm và bấm vào nó.' + (P[lv - 1].jitter ? ' Emoji bị xoay lệch cho rối mắt.' : ''),
  goal: (lv) => `tìm đúng ${P[lv - 1].goal} lần, sai lùi 1`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    let score = 0;
    let n = p.from;
    let locked = false;
    ctx.setGoal(0, p.goal);
    const grid = h('div', { class: 'g-grid ll-grid' });
    ctx.stage.replaceChildren(h('div', { class: 'g-wrap' }, grid));
    const fit = () => {
      grid.style.setProperty('--cols', n);
      grid.style.setProperty('--cell', `${ctx.cell(n, n, { gap: 4, max: 80, padH: 16, padW: 12 })}px`);
      grid.style.setProperty('--gap', '4px');
    };
    ctx.onResize(fit);

    const next = () => {
      n = Math.round(p.from + ((p.to - p.from) * score) / Math.max(1, p.goal - 1));
      fit();
      const pair = ctx.rng.shuffle(ctx.rng.pick(LOOKALIKE[ctx.rng.pick(p.tiers)]).slice());
      const odd = ctx.rng.int(0, n * n - 1);
      grid.replaceChildren(
        ...Array.from({ length: n * n }, (_, i) => {
          const im = emo(i === odd ? pair[1] : pair[0]);
          if (p.jitter) {
            const s = p.size ? ctx.rng.float(0.82, 1.08) : 1;
            im.style.transform = `rotate(${ctx.rng.int(-p.jitter, p.jitter)}deg) scale(${s})`;
          }
          const b = h('button', { class: 'll-cell', type: 'button' }, im);
          b.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            if (locked) return;
            if (i === odd) {
              locked = true;
              b.classList.add('found');
              ctx.good(b);
              score++;
              ctx.setGoal(score, p.goal);
              if (score >= p.goal) return ctx.win();
              ctx.after(380, () => {
                locked = false;
                next();
              });
            } else {
              ctx.bad(b);
              score = Math.max(0, score - 1);
              ctx.setGoal(score, p.goal);
            }
          });
          return b;
        })
      );
    };
    next();
  },
};
