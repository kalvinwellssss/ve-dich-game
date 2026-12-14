// Tìm điểm khác nhau: 2 bảng emoji gần như giống hệt, tìm các ô khác nhau.
import { h } from '../core/dom.js';
import { rounds } from '../core/game-ctx.js';
import { emo, SHAPES, LOOKALIKE } from '../core/emoji.js';

const P = [
  { n: 4, diffs: 3, rounds: 3, kinds: ['swap', 'empty'] },
  { n: 5, diffs: 4, rounds: 3, kinds: ['swap', 'empty', 'look'] },
  { n: 6, diffs: 5, rounds: 3, kinds: ['look', 'swap', 'rot'] },
  { n: 7, diffs: 6, rounds: 3, kinds: ['look', 'rot', 'flip'] },
  { n: 8, diffs: 7, rounds: 3, kinds: ['look', 'rot', 'flip'], mirror: true },
];

const pool = [...new Set(SHAPES)];
// emoji nhìn nghiêng (không đối xứng) → xoay/lật mới thấy khác
const DIRECTIONAL = Array.from('🐌🐢🐍🦖🐊🦓🦒🐘🦛🐪🦘🦩🦚🦜🐠🐬🐳🦈🐤🦆🐛🚗🚕🚙🚌🚎🚓🚑🚒🚐🛻🚚🚛🚜🛵🚲🛴🚁⛵🚤🚢🚀🔦🎺🎷🔑🍌🥕');
const partner = new Map();
for (const [a, b] of [...LOOKALIKE.easy, ...LOOKALIKE.mid]) {
  partner.set(a, b);
  partner.set(b, a);
}

export default {
  id: 'tim-khac-nhau',
  name: 'Tìm chỗ khác',
  icon: '🕵️',
  cat: 'quan-sat',
  limits: [120, 150, 180, 210, 250],
  rules: (lv) => 'Bấm vào các ô khác nhau giữa 2 bên.' + (P[lv - 1].mirror ? ' Bên thứ hai bị lật như soi gương.' : ''),
  goal: (lv) => `${P[lv - 1].rounds} bàn, mỗi bàn ${P[lv - 1].diffs} chỗ khác`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    const n = p.n;
    const N = n * n;
    let found = 0;
    ctx.setGoal(0, p.diffs * p.rounds);
    let fit = () => {};
    ctx.onResize(() => fit());

    rounds(ctx, p.rounds, (bi, done) => {
      const rng = ctx.rng;
      // ưu tiên emoji có cặp na ná để dễ tạo khác biệt kiểu "look"
      const withPartner = pool.filter((c) => partner.has(c));
      const base = Array.from({ length: N }, () => ({ ch: rng.chance(0.45) ? rng.pick(withPartner) : rng.pick(pool), rot: 0, flip: false, empty: false }));
      const other = base.map((c) => ({ ...c }));
      const diffAt = new Set(rng.sample([...Array(N).keys()], p.diffs));
      for (const i of diffAt) {
        const kinds = p.kinds.filter((k) => k !== 'look' || partner.has(base[i].ch));
        const k = rng.pick(kinds);
        const o = other[i];
        if (k === 'swap') {
          let ch;
          do ch = rng.pick(pool);
          while (ch === base[i].ch);
          o.ch = ch;
        } else if (k === 'look') o.ch = partner.get(base[i].ch);
        else if (k === 'rot' || k === 'flip') {
          base[i].ch = o.ch = rng.pick(DIRECTIONAL);
          if (k === 'rot') o.rot = rng.pick([90, 180, 270]);
          else o.flip = true;
        }
        else if (k === 'empty') o.empty = true;
      }
      const left = new Set(diffAt);

      const mk = (cells, mirrored) => {
        const g = h('div', { class: 'g-grid tk-grid', style: { '--cols': n } });
        const els = [];
        for (let r = 0; r < n; r++) {
          for (let c = 0; c < n; c++) {
            const i = r * n + (mirrored ? n - 1 - c : c);
            const cell = cells[i];
            const im = cell.empty ? h('span') : emo(cell.ch);
            let tf = '';
            if (cell.rot) tf += `rotate(${cell.rot}deg) `;
            if (cell.flip !== mirrored) tf += 'scaleX(-1)';
            if (tf && !cell.empty) im.style.transform = tf;
            const b = h('button', { class: 'tk-cell', type: 'button' }, im);
            b.dataset.i = i;
            b.addEventListener('pointerdown', (e) => {
              e.preventDefault();
              tap(i, b);
            });
            els.push(b);
          }
        }
        g.replaceChildren(...els);
        return g;
      };
      const gA = mk(base, false);
      const gB = mk(other, !!p.mirror);
      const box = h('div', { class: 'tk-pair' }, h('div', { class: 'panel tk-panel' }, gA), h('div', { class: 'panel tk-panel' }, gB));
      const info = h('p', { class: 'g-hint' });
      ctx.stage.replaceChildren(h('div', { class: 'g-wrap' }, box, info));
      const status = () => (info.textContent = `Còn ${left.size} chỗ khác`);
      status();

      fit = () => {
        const { w, h: hh } = ctx.size();
        const portrait = hh > w * 0.9;
        box.classList.toggle('col', portrait);
        const c = portrait ? Math.min((w - 40) / n, (hh - 100) / 2 / n) : Math.min((w - 70) / 2 / n, (hh - 70) / n);
        for (const g of [gA, gB]) {
          g.style.setProperty('--cell', `${Math.floor(Math.min(c, 64)) - 2}px`);
          g.style.setProperty('--gap', '2px');
        }
      };
      fit();

      const tap = (i, b) => {
        if (!left.has(i)) {
          if (!diffAt.has(i)) ctx.bad(b);
          return;
        }
        left.delete(i);
        for (const g of [gA, gB]) g.querySelector(`[data-i="${i}"]`)?.classList.add('found');
        ctx.good(null, 'pop');
        found++;
        ctx.setGoal(found, p.diffs * p.rounds);
        status();
        if (!left.size) ctx.after(500, done);
      };
    });
  },
};
