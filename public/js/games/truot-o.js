// Trượt ô số: trượt các ô vào chỗ trống để xếp lại 1, 2, 3… theo thứ tự.
import { h } from '../core/dom.js';
import { rounds } from '../core/game-ctx.js';

const P = [
  { sizes: [3, 3] },
  { sizes: [3, 4] },
  { sizes: [4, 4] },
  { sizes: [5] },
  { sizes: [5], deep: true },
];

export default {
  id: 'truot-o',
  name: 'Trượt số',
  icon: '🔲',
  cat: 'logic',
  limits: [150, 210, 260, 315, 284], // 15/12/2026: ải khó giảm khoảng 5%: ải 4–5 thêm 5% thời gian
  rules: 'Bấm ô cùng hàng hoặc cột với chỗ trống để trượt, xếp lại số theo thứ tự 1, 2, 3…',
  goal: (lv) => {
    const s = P[lv - 1].sizes;
    return `${s.length} bàn ${s.map((x) => `${x}×${x}`).join(', ')}`;
  },

  mount(ctx) {
    const p = P[ctx.level - 1];
    let fit = () => {};
    ctx.onResize(() => fit());

    rounds(ctx, p.sizes.length, (bi, done) => {
      const n = p.sizes[bi];
      const N = n * n;
      const board = [...Array(N).keys()].map((i) => (i + 1) % N); // 0 = chỗ trống
      let blank = N - 1;
      // xáo bằng nước đi hợp lệ ngẫu nhiên → luôn giải được
      let last = -1;
      const solvedNow = () => board.every((v, i) => v === (i + 1) % N);
      const steps = p.deep ? 600 : N * 25;
      for (let k = 0; k < steps || solvedNow(); k++) {
        const r = Math.floor(blank / n), c = blank % n;
        const opts = [];
        if (r > 0) opts.push(blank - n);
        if (r < n - 1) opts.push(blank + n);
        if (c > 0) opts.push(blank - 1);
        if (c < n - 1) opts.push(blank + 1);
        const nx = ctx.rng.pick(opts.filter((o) => o !== last));
        board[blank] = board[nx];
        board[nx] = 0;
        last = blank;
        blank = nx;
      }
      let finished = false;
      let moves = 0;

      const grid = h('div', { class: `g-grid to-grid n${n}`, style: { '--cols': n } });
      const info = h('p', { class: 'g-hint' });
      ctx.stage.replaceChildren(h('div', { class: 'g-wrap' }, grid, info));
      fit = () => {
        grid.style.setProperty('--cell', `${ctx.cell(n, n, { gap: 6, max: 100, padH: 50, padW: 16 })}px`);
        grid.style.setProperty('--gap', '6px');
      };
      fit();

      const tiles = board.map((_, i) => {
        const el = h('button', { class: 'tile to-tile', type: 'button' });
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          slide(i);
        });
        return el;
      });
      grid.replaceChildren(...tiles);

      const paint = () => {
        tiles.forEach((el, i) => {
          const v = board[i];
          el.textContent = v ? String(v) : '';
          el.classList.toggle('blank', !v);
          el.classList.toggle('ok', !!v && v === i + 1);
        });
        info.textContent = `${moves} lần trượt`;
      };

      const slide = (i) => {
        if (finished || i === blank) return;
        const r = Math.floor(i / n), c = i % n;
        const br = Math.floor(blank / n), bc = blank % n;
        if (r !== br && c !== bc) return ctx.bad(tiles[i]);
        const d = r === br ? Math.sign(c - bc) : Math.sign(r - br) * n;
        while (blank !== i) {
          const nx = blank + d;
          board[blank] = board[nx];
          board[nx] = 0;
          blank = nx;
        }
        moves++;
        ctx.sound('swap');
        paint();
        if (board.every((v, k) => v === (k + 1) % N)) {
          finished = true;
          grid.classList.add('solved');
          ctx.good(null, 'roundClear');
          ctx.after(600, done);
        }
      };
      paint();
    });
  },
};
