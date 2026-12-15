// Đã thấy chưa: từng emoji hiện ra, phán nó là MỚI hay ĐÃ THẤY ở trước rồi.
import { h } from '../core/dom.js';
import { emo, ANIMALS, FOODS, PLANTS, SPORTS, FACES, LOOKALIKE } from '../core/emoji.js';

// 15/12/2026: ải khó giảm khoảng 5% (ải 5: 38 → 36 câu)
const P = [
  { goal: 22, ms: 4000, pool: () => ANIMALS, n: 14 },
  { goal: 26, ms: 3600, pool: () => FOODS, n: 18 },
  { goal: 30, ms: 3200, pool: () => [...PLANTS, ...SPORTS], n: 22 },
  { goal: 34, ms: 2900, pool: () => LOOKALIKE.mid.flat(), n: 26 },
  { goal: 36, ms: 2600, pool: () => FACES, n: 30 },
];

export default {
  id: 'da-thay-chua',
  name: 'Đã thấy chưa',
  icon: '👀',
  cat: 'tri-nho',
  limits: [150, 170, 190, 210, 230],
  rules: 'Emoji hiện ra từng cái. Lần đầu gặp thì bấm "Mới", gặp lại thì bấm "Đã thấy".',
  goal: (lv) => `đúng ${P[lv - 1].goal} câu, sai hay chậm đều lùi 1`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    const rng = ctx.rng;
    const pool = rng.sample([...new Set(p.pool())], p.n);
    const seen = [];
    const recent = [];
    let unused = pool.slice();
    let score = 0;
    let cur = null;
    let isSeen = false;
    let t0 = 0;
    let locked = true;
    ctx.setGoal(0, p.goal);

    const card = h('div', { class: 'panel dt-card' });
    const bar = h('i');
    const timebar = h('div', { class: 'timebar' }, bar);
    const bNew = h('button', { class: 'choice dt-new', type: 'button' }, 'Mới');
    const bSeen = h('button', { class: 'choice dt-seen', type: 'button' }, 'Đã thấy');
    const count = h('p', { class: 'g-hint' });
    ctx.stage.replaceChildren(h('div', { class: 'g-wrap' }, timebar, card, h('div', { class: 'g-row' }, bNew, bSeen), count));
    const fit = () => {
      const { w, h: hh } = ctx.size();
      card.style.setProperty('--s', `${Math.max(110, Math.min(w * 0.5, hh - 210, 220))}px`);
    };
    fit();
    ctx.onResize(fit);

    const next = () => {
      const canSeen = seen.filter((c) => !recent.slice(-1).includes(c));
      const wantSeen = unused.length === 0 || (canSeen.length > 0 && rng.chance(seen.length < 3 ? 0.3 : 0.5));
      if (wantSeen && canSeen.length) {
        cur = rng.pick(canSeen);
        isSeen = true;
      } else {
        cur = unused.splice(rng.int(0, unused.length - 1), 1)[0];
        isSeen = false;
        seen.push(cur);
      }
      recent.push(cur);
      card.replaceChildren(emo(cur));
      card.classList.remove('pop');
      void card.offsetWidth;
      card.classList.add('pop');
      count.textContent = `Đã xuất hiện ${seen.length} emoji khác nhau`;
      t0 = performance.now();
      locked = false;
    };

    const add = (d) => {
      score = Math.max(0, score + d);
      ctx.setGoal(score, p.goal);
      if (score >= p.goal) ctx.win();
    };

    const judge = (saidSeen, btn) => {
      if (locked) return;
      locked = true;
      if (saidSeen === isSeen) {
        ctx.good(btn, 'tap');
        add(1);
        ctx.after(160, next);
      } else {
        ctx.bad(btn);
        ctx.toast(isSeen ? 'Thấy rồi mà' : 'Mới đấy', 700, 'bad');
        add(-1);
        ctx.after(650, next);
      }
    };
    bNew.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      judge(false, bNew);
    });
    bSeen.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      judge(true, bSeen);
    });

    ctx.loop(() => {
      if (locked) return;
      const k = 1 - (performance.now() - t0) / p.ms;
      bar.style.transform = `scaleX(${Math.max(0, k)})`;
      timebar.classList.toggle('low', k < 0.3);
      if (k <= 0) {
        locked = true;
        ctx.bad(card);
        ctx.toast('Chậm quá', 700, 'bad');
        add(-1);
        ctx.after(650, next);
      }
    });
    ctx.after(400, next);
  },
};
