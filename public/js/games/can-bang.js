// Cân thăng bằng: nhìn các cân đang cân bằng, suy ra món hỏi nặng bằng bao nhiêu món nhẹ nhất.
import { h } from '../core/dom.js';
import { emo } from '../core/emoji.js';

const ITEMS = Array.from('🍎🍌🍇🍉🍍🥥🍓🍒🥕🧀🍩🎁🧸⚽🏀🎲🔔💎🪙🧱🎃🥚');

const P = [
  { t: 2, goal: 5, step: [1, 3], combo: 0 },
  { t: 3, goal: 6, step: [1, 3], combo: 0 },
  { t: 3, goal: 6, step: [1, 4], combo: 0.3, mix: true },
  { t: 4, goal: 7, step: [1, 3], combo: 0.5, mix: true },
  { t: 4, goal: 8, step: [1, 4], combo: 1, mix: true, extraLeft: true },
];

function makeQuestion(p, rng) {
  const items = rng.sample(ITEMS, p.t);
  const w = [1];
  for (let i = 1; i < p.t; i++) w.push(w[i - 1] + rng.int(p.step[0], p.step[1]));
  const eqs = [];
  for (let i = 1; i < p.t; i++) {
    const cands = [];
    for (const a of [1, 2]) {
      const extras = p.extraLeft && i >= 2 ? [-1, 0] : [-1];
      for (const ex of extras) {
        const left = a * w[i] + (ex >= 0 ? w[ex] : 0);
        for (let j = p.mix ? 1 : i - 1; j < i; j++) {
          const lows = j === 0 ? [0] : [j];
          for (const lj of lows) {
            const q = Math.floor(left / w[lj]);
            const r = left - q * w[lj];
            const count = q + r;
            if (q < 1 || count > 7 || (lj === 0 && q > 7)) continue;
            const R = [];
            if (q) R.push([lj, q]);
            if (r) R.push([0, r]);
            const L = [[i, a]];
            if (ex >= 0) L.push([ex, 1]);
            cands.push({ L, R });
          }
        }
        // luôn có phương án dùng toàn món nhẹ nhất
        if (left <= 7) {
          const L = [[i, a]];
          if (ex >= 0) L.push([ex, 1]);
          cands.push({ L, R: [[0, left]] });
        }
      }
    }
    // nếu không có cách gọn, dùng i-1 + 0
    if (!cands.length) {
      const q = Math.floor(w[i] / w[i - 1]);
      const r = w[i] - q * w[i - 1];
      cands.push({ L: [[i, 1]], R: [[i - 1, q], ...(r ? [[0, r]] : [])] });
    }
    // ưu tiên phương trình có món trung gian (bắt phải thế vào)
    const chained = cands.filter((c) => c.R.some(([k]) => k !== 0));
    eqs.push(rng.pick(chained.length && rng.chance(0.85) ? chained : cands));
  }
  // câu hỏi
  const top = p.t - 1;
  let ask;
  if (rng.chance(p.combo) && p.t >= 3) {
    const other = rng.int(1, top - 1);
    ask = [[top, 1], [other, rng.int(1, 2)]];
  } else {
    ask = [[top, rng.int(1, 2)]];
    // đừng hỏi y hệt vế trái của cân cuối (lộ đáp án)
    const L = eqs[eqs.length - 1].L;
    if (L.length === 1 && L[0][1] === ask[0][1]) ask[0][1] = ask[0][1] === 1 ? 2 : 3;
  }
  const answer = ask.reduce((s, [k, c]) => s + w[k] * c, 0);
  const opts = new Set([answer]);
  const deltas = rng.shuffle([1, -1, 2, -2, w[1], -w[1], 3, -3]);
  for (const d of deltas) {
    if (opts.size >= 4) break;
    if (answer + d > 0) opts.add(answer + d);
  }
  return { items, eqs, ask, answer, opts: rng.shuffle([...opts]) };
}

const pan = (items, list) => {
  const kids = [];
  for (const [k, c] of list) for (let x = 0; x < c; x++) kids.push(emo(items[k]));
  return h('div', { class: 'cb-pan' }, kids);
};
const scale = (left, right, cls = '') => h('div', { class: `cb-scale ${cls}` }, h('div', { class: 'cb-side' }, left), h('div', { class: 'cb-eq' }, '='), h('div', { class: 'cb-side' }, right), h('i', { class: 'cb-beam' }));

export default {
  id: 'can-bang',
  name: 'Cân đồ',
  icon: '⚖️',
  cat: 'logic',
  limits: [150, 200, 230, 270, 300],
  rules: 'Nhìn các cân đang thăng bằng rồi đoán cân cuối nặng bằng mấy món nhỏ nhất.',
  goal: (lv) => `đúng ${P[lv - 1].goal} câu, sai lùi 1`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    let score = 0;
    let locked = false;
    ctx.setGoal(0, p.goal);
    const wrap = h('div', { class: 'g-wrap cb-wrap' });
    ctx.stage.replaceChildren(wrap);

    const fit = () => {
      const { w, h: hh } = ctx.size();
      const rowsN = p.t + 1;
      const e = Math.max(20, Math.min(40, (hh - 120) / rowsN / 1.9, w / 18));
      wrap.style.setProperty('--e', `${Math.round(e)}px`);
    };
    fit();
    ctx.onResize(fit);

    const next = () => {
      const q = makeQuestion(p, ctx.rng);
      const base = q.items[0];
      const asks = h('div', { class: 'cb-side' }, h('div', { class: 'cb-pan ask' }, h('b', null, '?'), h('span', null, '×'), emo(base)));
      const opts = q.opts.map((v) => {
        const b = h('button', { class: 'choice cb-opt', type: 'button' }, String(v));
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          judge(v === q.answer, b, q);
        });
        return b;
      });
      wrap.replaceChildren(
        h('div', { class: 'cb-list' }, ...q.eqs.map((eq) => scale(pan(q.items, eq.L), pan(q.items, eq.R)))),
        h('div', { class: 'cb-question' }, h('div', { class: 'cb-scale ask' }, h('div', { class: 'cb-side' }, pan(q.items, q.ask)), h('div', { class: 'cb-eq' }, '='), asks, h('i', { class: 'cb-beam' }))),
        h('div', { class: 'cb-opts' }, opts)
      );
      locked = false;
    };

    const judge = (ok, btn, q) => {
      if (locked) return;
      locked = true;
      if (ok) {
        ctx.good(btn);
        score++;
        ctx.setGoal(score, p.goal);
        if (score >= p.goal) return ctx.win();
        ctx.after(450, next);
      } else {
        ctx.bad(btn);
        score = Math.max(0, score - 1);
        ctx.setGoal(score, p.goal);
        ctx.toast(`Đáp án: ${q.answer}`, 1200, 'bad');
        ctx.after(1400, next);
      }
    };
    next();
  },
};
