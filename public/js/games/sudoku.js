// Sudoku mini: điền số sao cho mỗi hàng, mỗi cột, mỗi khối không trùng số.
import { h } from '../core/dom.js';
import { rounds } from '../core/game-ctx.js';

const P = [
  { n: 4, br: 2, bc: 2, boards: 3, givens: 7 },
  { n: 6, br: 2, bc: 3, boards: 2, givens: 18 },
  { n: 6, br: 2, bc: 3, boards: 2, givens: 14 },
  { n: 6, br: 2, bc: 3, boards: 2, givens: 0 },
  { n: 9, br: 3, bc: 3, boards: 1, givens: 36 },
];

// ---- bộ giải: đếm nghiệm (dừng ở 2) bằng bitmask + chọn ô ít khả năng nhất
function solver(n, br, bc) {
  const full = (1 << n) - 1;
  const boxOf = (r, c) => Math.floor(r / br) * (n / bc) + Math.floor(c / bc);
  return function count(grid, limit = 2, fill = false) {
    const g = grid.slice();
    const rows = new Array(n).fill(0), cols = new Array(n).fill(0), boxes = new Array(n).fill(0);
    for (let i = 0; i < n * n; i++) {
      const v = g[i];
      if (!v) continue;
      const r = Math.floor(i / n), c = i % n, b = 1 << (v - 1);
      if (rows[r] & b || cols[c] & b || boxes[boxOf(r, c)] & b) return 0;
      rows[r] |= b;
      cols[c] |= b;
      boxes[boxOf(r, c)] |= b;
    }
    let found = 0;
    let result = null;
    const rec = (rng) => {
      let best = -1, bestMask = 0, bestCnt = 99;
      for (let i = 0; i < n * n; i++) {
        if (g[i]) continue;
        const r = Math.floor(i / n), c = i % n;
        const m = full & ~(rows[r] | cols[c] | boxes[boxOf(r, c)]);
        let cnt = 0;
        for (let x = m; x; x &= x - 1) cnt++;
        if (cnt < bestCnt) {
          best = i;
          bestMask = m;
          bestCnt = cnt;
          if (cnt <= 1) break;
        }
      }
      if (best < 0) {
        found++;
        if (fill && !result) result = g.slice();
        return found >= limit;
      }
      if (!bestCnt) return false;
      const r = Math.floor(best / n), c = best % n, bx = boxOf(r, c);
      let vals = [];
      for (let v = 1; v <= n; v++) if (bestMask & (1 << (v - 1))) vals.push(v);
      if (rng) vals = rng.shuffle(vals);
      for (const v of vals) {
        const b = 1 << (v - 1);
        g[best] = v;
        rows[r] |= b;
        cols[c] |= b;
        boxes[bx] |= b;
        if (rec(rng)) return true;
        rows[r] &= ~b;
        cols[c] &= ~b;
        boxes[bx] &= ~b;
        g[best] = 0;
      }
      return false;
    };
    count.rng = count.rng || null;
    rec(count.rng);
    return fill ? result : found;
  };
}

function makeSudoku(p, rng) {
  const { n, br, bc } = p;
  const count = solver(n, br, bc);
  count.rng = rng;
  const solution = count(new Array(n * n).fill(0), 1, true);
  count.rng = null;
  const puzzle = solution.slice();
  const order = rng.shuffle([...Array(n * n).keys()]);
  let left = n * n;
  for (const i of order) {
    if (p.givens && left <= p.givens) break;
    const keep = puzzle[i];
    puzzle[i] = 0;
    if (count(puzzle, 2) !== 1) puzzle[i] = keep;
    else left--;
  }
  return { puzzle, solution };
}

export default {
  id: 'sudoku',
  name: 'Sudoku',
  icon: '🔢',
  cat: 'logic',
  limits: [150, 210, 250, 294, 300], // 15/12/2026: ải khó giảm khoảng 5%: ải 4 thêm 5% thời gian
  rules: (lv) => `Điền số 1 tới ${P[lv - 1].n} sao cho mỗi hàng, mỗi cột và mỗi khối viền đậm không trùng số.`,
  goal: (lv) => `${P[lv - 1].boards} bàn ${P[lv - 1].n}×${P[lv - 1].n}`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    const n = p.n;
    let fit = () => {};
    ctx.onResize(() => fit());

    rounds(ctx, p.boards, (bi, done) => {
      const { puzzle } = makeSudoku(p, ctx.rng);
      const vals = puzzle.slice();
      let sel = -1;
      let finished = false;

      const grid = h('div', { class: `g-grid sd-grid n${n}`, style: { '--cols': n } });
      const pad = h('div', { class: 'sd-pad' });
      ctx.stage.replaceChildren(h('div', { class: 'g-wrap' }, grid, pad));
      fit = () => {
        const { w, h: hh } = ctx.size();
        const portrait = hh > w * 1.1;
        const padRows = n === 9 ? (portrait ? 2 : 1) : 1;
        const c = ctx.cell(n, n, { gap: 0, max: 74, padH: 30 + padRows * 62, padW: 16 });
        grid.style.setProperty('--cell', `${c}px`);
        grid.style.setProperty('--gap', '0px');
        pad.style.setProperty('--pc', n === 9 && portrait ? 5 : n + 1);
      };
      fit();

      const cells = vals.map((v, i) => {
        const r = Math.floor(i / n), c = i % n;
        const cls = ['sd-cell'];
        if (puzzle[i]) cls.push('given');
        if ((c + 1) % p.bc === 0 && c < n - 1) cls.push('bR');
        if ((r + 1) % p.br === 0 && r < n - 1) cls.push('bB');
        const el = h('button', { class: cls.join(' '), type: 'button' }, v ? String(v) : '');
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (finished) return;
          sel = i;
          ctx.sound('tap');
          paint();
        });
        return el;
      });
      grid.replaceChildren(...cells);

      const keys = [];
      for (let v = 1; v <= n; v++) keys.push(v);
      pad.replaceChildren(
        ...keys.map((v) => {
          const b = h('button', { class: 'choice sd-key', type: 'button' }, String(v));
          b.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            put(v);
          });
          return b;
        }),
        (() => {
          const b = h('button', { class: 'choice sd-key erase', type: 'button', 'aria-label': 'Xoá' }, '⌫');
          b.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            put(0);
          });
          return b;
        })()
      );

      const boxOf = (i) => Math.floor(Math.floor(i / n) / p.br) * (n / p.bc) + Math.floor((i % n) / p.bc);
      const peers = (i, j) => i !== j && (Math.floor(i / n) === Math.floor(j / n) || i % n === j % n || boxOf(i) === boxOf(j));

      const paint = () => {
        const selV = sel >= 0 ? vals[sel] : 0;
        cells.forEach((el, i) => {
          el.textContent = vals[i] ? String(vals[i]) : '';
          let clash = false;
          if (vals[i]) for (let j = 0; j < n * n; j++) if (vals[j] === vals[i] && peers(i, j)) clash = true;
          el.classList.toggle('clash', clash && !puzzle[i]);
          el.classList.toggle('sel', i === sel);
          el.classList.toggle('peer', sel >= 0 && peers(i, sel));
          el.classList.toggle('same', !!selV && vals[i] === selV && i !== sel);
        });
      };

      const put = (v) => {
        if (finished || sel < 0 || puzzle[sel]) return;
        vals[sel] = v;
        ctx.sound(v ? 'tap' : 'deselect');
        paint();
        if (vals.every((x) => x)) {
          let ok = true;
          for (let i = 0; i < n * n && ok; i++) for (let j = 0; j < n * n; j++) if (vals[i] === vals[j] && peers(i, j)) ok = false;
          if (ok) {
            finished = true;
            grid.classList.add('solved');
            ctx.good(null, 'roundClear');
            ctx.after(700, done);
          } else {
            ctx.toast('Còn số bị trùng', 900, 'bad');
          }
        }
      };
      // chọn sẵn ô trống đầu tiên
      sel = vals.findIndex((x) => !x);
      paint();
    });
  },
};
