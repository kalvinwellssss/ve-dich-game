// Lật thẻ tìm cặp: lật 2 thẻ, giống nhau thì giữ lại, khác thì úp xuống.
import { h } from '../core/dom.js';
import { rounds } from '../core/game-ctx.js';
import { emo, ANIMALS, FOODS, PLANTS, SPORTS, FACES, LOOKALIKE } from '../core/emoji.js';

// Mỗi bàn [hàng, cột]. Tổng số thẻ mỗi ải nhiều hơn bản đầu khoảng 10%, giữ nguyên giờ.
const P = [
  { boards: [[3, 6], [3, 6]], set: () => ANIMALS },
  { boards: [[4, 5], [4, 6]], set: () => FOODS },
  { boards: [[5, 6], [6, 6]], set: () => [...PLANTS, ...SPORTS] },
  { boards: [[5, 8]], set: () => LOOKALIKE.mid.flat() },
  { boards: [[5, 8], [5, 8]], set: () => FACES },
];
const pairsOf = (p) => p.boards.reduce((s, [a, b]) => s + (a * b) / 2, 0);

export default {
  id: 'lat-the',
  name: 'Lật thẻ',
  icon: '🃏',
  cat: 'tri-nho',
  limits: [200, 240, 270, 270, 315], // 15/12/2026: ải khó giảm khoảng 5%: ải 5 thêm 5% thời gian
  rules: (lv) => `Lật 2 thẻ mỗi lượt. Giống nhau thì giữ, khác thì úp lại.${lv >= 4 ? ' Hình ở ải này na ná nhau lắm.' : ''}`,
  goal: (lv) => {
    const p = P[lv - 1];
    return `tìm hết ${pairsOf(p)} cặp${p.boards.length > 1 ? ` qua ${p.boards.length} bàn` : ''}`;
  },

  mount(ctx) {
    const p = P[ctx.level - 1];
    const total = pairsOf(p);
    let found = 0;
    ctx.setGoal(0, total);
    let fit = () => {};
    ctx.onResize(() => fit());

    rounds(ctx, p.boards.length, (bi, done) => {
      const [ra, rb] = p.boards[bi];
      const pairs = (ra * rb) / 2;
      const kinds = ctx.rng.sample([...new Set(p.set())], pairs);
      const deck = ctx.rng.shuffle([...kinds, ...kinds]);
      let open = []; // thẻ đang ngửa chưa ghép
      let left = pairs;
      const grid = h('div', { class: 'g-grid lt-grid' });
      ctx.stage.replaceChildren(h('div', { class: 'g-wrap' }, grid));
      fit = () => {
        const { w, h: hh } = ctx.size();
        const [cols, rows] = w >= hh ? [Math.max(ra, rb), Math.min(ra, rb)] : [Math.min(ra, rb), Math.max(ra, rb)];
        grid.style.setProperty('--cols', cols);
        grid.style.setProperty('--cell', `${ctx.cell(cols, rows, { gap: 8, max: 104, padH: 16, padW: 8 })}px`);
        grid.style.setProperty('--gap', '8px');
      };
      fit();

      const closeOpen = () => {
        for (const c of open) c.el.classList.remove('up');
        open = [];
      };

      grid.replaceChildren(
        ...deck.map((ch) => {
          const el = h('button', { class: 'lt-card', type: 'button' }, h('span', { class: 'lt-back' }), h('span', { class: 'lt-front' }, emo(ch)));
          const card = { el, ch, done: false };
          el.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            if (card.done || el.classList.contains('up')) return;
            if (open.length === 2) closeOpen(); // bấm tiếp khi 2 thẻ sai còn ngửa: úp luôn
            el.classList.add('up');
            ctx.sound('tap');
            open.push(card);
            if (open.length < 2) return;
            const [x, y] = open;
            if (x.ch === y.ch) {
              x.done = y.done = true;
              open = [];
              ctx.after(180, () => {
                x.el.classList.add('done');
                y.el.classList.add('done');
              });
              ctx.good(null, 'match');
              found++;
              left--;
              ctx.setGoal(found, total);
              if (left === 0) ctx.after(450, done);
            } else {
              const pair = open.slice();
              ctx.after(750, () => {
                if (open.length === 2 && open[0] === pair[0] && open[1] === pair[1]) closeOpen();
              });
            }
          });
          return el;
        })
      );
    });
  },
};
