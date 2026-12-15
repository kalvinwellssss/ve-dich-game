// Giống hay khác: 2 bảng emoji, phán thật nhanh giống hệt hay có chỗ khác.
import { h } from '../core/dom.js';
import { emo, LOOKALIKE } from '../core/emoji.js';

// 15/12/2026: ải khó giảm khoảng 5% (ải 4: 24 → 23 câu, ải 5: 26 → 25 câu)
const P = [
  { cols: 1, rows: 1, goal: 18, ms: 4000, tier: 'easy', minus: 1 },
  { cols: 2, rows: 2, goal: 20, ms: 3800, tier: 'easy', minus: 1 },
  { cols: 3, rows: 3, goal: 22, ms: 3600, tier: 'mid', minus: 1 },
  { cols: 4, rows: 3, goal: 23, ms: 3400, tier: 'mid', minus: 2 },
  { cols: 4, rows: 4, goal: 25, ms: 3200, tier: 'hard', minus: 2 },
];

export default {
  id: 'giong-khac',
  name: 'Giống hay khác',
  icon: '👯',
  cat: 'phan-xa',
  limits: [150, 160, 165, 170, 180],
  rules: 'Hai bên giống hệt thì bấm "Giống", lệch 1 chỗ thì bấm "Khác".',
  goal: (lv) => `đúng ${P[lv - 1].goal} câu, sai lùi ${P[lv - 1].minus}`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    const pairs = LOOKALIKE[p.tier];
    const n = p.cols * p.rows;
    let score = 0;
    let answer = null;
    let t0 = 0;
    let locked = false;
    ctx.setGoal(0, p.goal);

    const left = h('div', { class: 'g-grid', style: { '--cols': p.cols } });
    const right = h('div', { class: 'g-grid', style: { '--cols': p.cols } });
    const bar = h('i');
    const timebar = h('div', { class: 'timebar' }, bar);
    const yes = h('button', { class: 'choice gk-yes', type: 'button' }, 'Giống');
    const no = h('button', { class: 'choice gk-no', type: 'button' }, 'Khác');
    const pairBox = h('div', { class: 'gk-pair' }, h('div', { class: 'panel gk-panel' }, left), h('span', { class: 'gk-vs' }, 'vs'), h('div', { class: 'panel gk-panel' }, right));
    ctx.stage.replaceChildren(h('div', { class: 'g-wrap' }, timebar, pairBox, h('div', { class: 'g-row' }, yes, no)));

    const fit = () => {
      const { w, h: hh } = ctx.size();
      const cw = (w - 120) / 2 / p.cols;
      const ch = (hh - 190) / p.rows;
      const c = Math.max(26, Math.floor(Math.min(cw, ch, p.cols === 1 ? 150 : 84)));
      for (const g of [left, right]) {
        g.style.setProperty('--cell', `${c}px`);
        g.style.setProperty('--gap', '4px');
      }
    };
    fit();
    ctx.onResize(fit);

    const cell = (ch) => h('div', { class: 'gk-cell' }, emo(ch));

    const nextItem = () => {
      const chars = [];
      for (let i = 0; i < n; i++) chars.push(ctx.rng.pick(ctx.rng.pick(pairs)));
      const other = chars.slice();
      answer = ctx.rng.chance(0.5);
      if (!answer) {
        const i = ctx.rng.int(0, n - 1);
        const pair = pairs.find((pp) => pp.includes(chars[i]));
        other[i] = pair[0] === chars[i] ? pair[1] : pair[0];
      }
      left.replaceChildren(...chars.map(cell));
      right.replaceChildren(...other.map(cell));
      t0 = performance.now();
      locked = false;
    };

    const judge = (said, btn) => {
      if (locked) return;
      locked = true;
      if (said === answer) {
        score++;
        ctx.good(btn);
      } else {
        score = Math.max(0, score - p.minus);
        ctx.bad(btn);
        ctx.toast(answer ? 'Giống mà' : 'Khác mà', 700, 'bad');
      }
      ctx.setGoal(score, p.goal);
      if (score >= p.goal) return ctx.win();
      ctx.after(said === answer ? 160 : 650, nextItem);
    };
    yes.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      judge(true, yes);
    });
    no.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      judge(false, no);
    });

    ctx.loop(() => {
      if (locked) return;
      const left01 = 1 - (performance.now() - t0) / p.ms;
      bar.style.transform = `scaleX(${Math.max(0, left01)})`;
      timebar.classList.toggle('low', left01 < 0.3);
      if (left01 <= 0) {
        locked = true;
        score = Math.max(0, score - p.minus);
        ctx.setGoal(score, p.goal);
        ctx.bad(pairBox);
        ctx.toast('Chậm quá', 700, 'bad');
        ctx.after(650, nextItem);
      }
    });
    nextItem();
  },
};
