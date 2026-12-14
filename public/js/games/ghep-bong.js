// Ghép bóng đen: nhìn cái bóng, chọn đúng emoji tạo ra nó (hoặc ngược lại).
import { h } from '../core/dom.js';
import { emo, SHAPES, LOOKALIKE } from '../core/emoji.js';

const P = [
  { opts: 4, goal: 12, rot: 0, reverse: 0, similar: 0 },
  { opts: 6, goal: 14, rot: 0, reverse: 0.3, similar: 0.3 },
  { opts: 6, goal: 15, rot: 30, reverse: 0.4, similar: 0.5 },
  { opts: 8, goal: 16, rot: 90, reverse: 0.5, similar: 0.7 },
  { opts: 9, goal: 18, rot: 180, reverse: 0.5, similar: 1 },
];

const pool = [...new Set(SHAPES)];
const partners = new Map();
for (const [a, b] of [...LOOKALIKE.easy, ...LOOKALIKE.mid]) {
  if (!partners.has(a)) partners.set(a, new Set());
  if (!partners.has(b)) partners.set(b, new Set());
  partners.get(a).add(b);
  partners.get(b).add(a);
}

export default {
  id: 'ghep-bong',
  name: 'Đoán bóng',
  icon: '👤',
  cat: 'quan-sat',
  limits: [100, 130, 160, 190, 220],
  rules: (lv) => {
    const p = P[lv - 1];
    return 'Bấm emoji khớp với cái bóng đen.' + (p.reverse ? ' Có lúc hỏi ngược: cho emoji, chọn bóng.' : '') + (p.rot ? ' Bóng có thể bị xoay.' : '');
  },
  goal: (lv) => `đúng ${P[lv - 1].goal} câu, sai lùi 1`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    const rng = ctx.rng;
    let score = 0;
    let locked = false;
    ctx.setGoal(0, p.goal);
    const wrap = h('div', { class: 'g-wrap gb-wrap' });
    ctx.stage.replaceChildren(wrap);
    const fit = () => {
      const { w, h: hh } = ctx.size();
      const cols = p.opts <= 4 ? 4 : p.opts <= 6 ? 3 : p.opts === 8 ? 4 : 3;
      const rowsN = Math.ceil(p.opts / cols);
      const portrait = hh > w;
      const big = Math.min(portrait ? hh * 0.3 : hh * 0.42, w * 0.4, 220);
      const opt = Math.min((w - 40) / cols - 12, (hh - big - 60) / rowsN - 12, 110);
      wrap.style.setProperty('--big', `${Math.round(big)}px`);
      wrap.style.setProperty('--opt', `${Math.max(48, Math.round(opt))}px`);
      wrap.style.setProperty('--gc', cols);
    };
    fit();
    ctx.onResize(fit);

    const next = () => {
      const target = rng.pick(pool);
      const opts = new Set([target]);
      if (rng.chance(p.similar) && partners.has(target)) for (const x of partners.get(target)) if (opts.size < p.opts) opts.add(x);
      while (opts.size < p.opts) opts.add(rng.pick(pool));
      const list = rng.shuffle([...opts]);
      const reverse = rng.chance(p.reverse);
      const tilt = () => (p.rot ? rng.int(-p.rot, p.rot) : 0);

      const show = emo(target);
      show.classList.add(reverse ? 'gb-color' : 'gb-shadow');
      if (!reverse) show.style.transform = `rotate(${tilt()}deg)`;
      const q = h('div', { class: 'panel gb-big' }, show);
      const btns = list.map((ch) => {
        const im = emo(ch);
        if (reverse) {
          im.classList.add('gb-shadow');
          im.style.transform = `rotate(${tilt()}deg)`;
        }
        const b = h('button', { class: 'gb-opt', type: 'button' }, im);
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (locked) return;
          locked = true;
          if (ch === target) {
            ctx.good(b);
            score++;
            ctx.setGoal(score, p.goal);
            if (score >= p.goal) return ctx.win();
            ctx.after(300, next);
          } else {
            ctx.bad(b);
            score = Math.max(0, score - 1);
            ctx.setGoal(score, p.goal);
            show.classList.remove('gb-shadow');
            show.classList.add('gb-color');
            ctx.after(900, next);
          }
        });
        return b;
      });
      wrap.replaceChildren(h('p', { class: 'g-hint' }, reverse ? 'Đâu là bóng của emoji này?' : 'Bóng này của emoji nào?'), q, h('div', { class: 'gb-opts' }, btns));
      locked = false;
    };
    next();
  },
};
