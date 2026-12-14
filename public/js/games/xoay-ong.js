// Xoay ống nước: xoay các ô ống để nước từ máy bơm chảy tới mọi ô, không đầu ống nào hở.
import { h } from '../core/dom.js';
import { rounds } from '../core/game-ctx.js';

const U = 1, R = 2, D = 4, L = 8;
const DIRS = [
  [U, 0, -1, D],
  [R, 1, 0, L],
  [D, 0, 1, U],
  [L, -1, 0, R],
];
const rot = (m, k) => {
  for (let i = 0; i < ((k % 4) + 4) % 4; i++) m = ((m << 1) | (m >> 3)) & 15;
  return m;
};

const P = [
  { n: 4, boards: 2 },
  { n: 5, boards: 2 },
  { n: 6, boards: 2 },
  { n: 7, boards: 2 },
  { n: 8, boards: 2 },
];

// Cây khung ngẫu nhiên (Prim) → mỗi ô 1 kiểu ống
function makeTree(n, rng) {
  const N = n * n;
  const mask = new Array(N).fill(0);
  const inTree = new Array(N).fill(false);
  const src = Math.floor(n / 2) * n + Math.floor(n / 2);
  inTree[src] = true;
  const frontier = [];
  const pushEdges = (i) => {
    const c = i % n, r = Math.floor(i / n);
    for (const [bit, dc, dr, back] of DIRS) {
      const cc = c + dc, rr = r + dr;
      if (cc < 0 || rr < 0 || cc >= n || rr >= n) continue;
      const j = rr * n + cc;
      if (!inTree[j]) frontier.push([i, j, bit, back]);
    }
  };
  pushEdges(src);
  while (frontier.length) {
    const k = rng.int(0, frontier.length - 1);
    const [i, j, bit, back] = frontier.splice(k, 1)[0];
    if (inTree[j]) continue;
    // hạn chế ô 4 ngả cho đỡ rối
    const deg = (m) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1);
    if (deg(mask[i]) >= 3 && rng.chance(0.85) && frontier.some((f) => !inTree[f[1]])) {
      frontier.push([i, j, bit, back]);
      continue;
    }
    inTree[j] = true;
    mask[i] |= bit;
    mask[j] |= back;
    pushEdges(j);
  }
  return { mask, src };
}

function pipeSvg(m, isSrc) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  const seg = (x2, y2) => {
    const l = document.createElementNS(NS, 'line');
    l.setAttribute('x1', 50);
    l.setAttribute('y1', 50);
    l.setAttribute('x2', x2);
    l.setAttribute('y2', y2);
    return l;
  };
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'xo-pipe');
  if (m & U) g.append(seg(50, -4));
  if (m & R) g.append(seg(104, 50));
  if (m & D) g.append(seg(50, 104));
  if (m & L) g.append(seg(-4, 50));
  const deg = (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1);
  const dot = document.createElementNS(NS, 'circle');
  dot.setAttribute('cx', 50);
  dot.setAttribute('cy', 50);
  dot.setAttribute('r', isSrc ? 26 : deg === 1 ? 20 : 15);
  dot.setAttribute('class', isSrc ? 'xo-src' : deg === 1 ? 'xo-end' : 'xo-joint');
  g.append(dot);
  svg.append(g);
  return svg;
}

export default {
  id: 'xoay-ong',
  name: 'Xoay ống',
  icon: '🚰',
  cat: 'logic',
  limits: [150, 200, 240, 280, 300],
  rules: 'Bấm ô để xoay ống, nối cho nước từ máy bơm chảy khắp bàn, không hở đầu nào.',
  goal: (lv) => `${P[lv - 1].boards} bàn ${P[lv - 1].n}×${P[lv - 1].n}`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    const n = p.n;
    const N = n * n;
    let fit = () => {};
    ctx.onResize(() => fit());

    rounds(ctx, p.boards, (bi, done) => {
      const { mask, src } = makeTree(n, ctx.rng);
      const turns = mask.map(() => ctx.rng.int(0, 3));
      let finished = false;
      const cur = (i) => rot(mask[i], turns[i]);

      const grid = h('div', { class: 'g-grid xo-grid', style: { '--cols': n } });
      ctx.stage.replaceChildren(h('div', { class: 'g-wrap' }, grid));
      fit = () => {
        grid.style.setProperty('--cell', `${ctx.cell(n, n, { gap: 0, max: 84, padH: 20, padW: 12 })}px`);
        grid.style.setProperty('--gap', '0px');
      };
      fit();

      const tiles = mask.map((m, i) => {
        const svg = pipeSvg(m, i === src);
        svg.style.transform = `rotate(${turns[i] * 90}deg)`;
        const b = h('button', { class: 'xo-tile', type: 'button' }, svg);
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (finished) return;
          turns[i]++;
          svg.style.transform = `rotate(${turns[i] * 90}deg)`;
          ctx.sound('rotate');
          update();
        });
        return b;
      });
      grid.replaceChildren(...tiles);

      const check = () => {
        // nước chảy theo các khớp nối khớp nhau 2 chiều
        const wet = new Array(N).fill(false);
        const st = [src];
        wet[src] = true;
        while (st.length) {
          const i = st.pop();
          const c = i % n, r = Math.floor(i / n);
          const m = cur(i);
          for (const [bit, dc, dr, back] of DIRS) {
            if (!(m & bit)) continue;
            const cc = c + dc, rr = r + dr;
            if (cc < 0 || rr < 0 || cc >= n || rr >= n) continue;
            const j = rr * n + cc;
            if (!wet[j] && cur(j) & back) {
              wet[j] = true;
              st.push(j);
            }
          }
        }
        if (wet.includes(false)) return { wet, solved: false };
        // không còn đầu ống hở
        for (let i = 0; i < N; i++) {
          const c = i % n, r = Math.floor(i / n);
          const m = cur(i);
          for (const [bit, dc, dr, back] of DIRS) {
            if (!(m & bit)) continue;
            const cc = c + dc, rr = r + dr;
            if (cc < 0 || rr < 0 || cc >= n || rr >= n) return { wet, solved: false };
            if (!(cur(rr * n + cc) & back)) return { wet, solved: false };
          }
        }
        return { wet, solved: true };
      };

      const update = () => {
        const { wet, solved } = check();
        tiles.forEach((t, i) => t.classList.toggle('wet', wet[i]));
        if (!solved) return;
        finished = true;
        grid.classList.add('solved');
        ctx.good(null, 'roundClear');
        ctx.after(600, done);
      };

      // xáo xong mà lỡ trùng lời giải thì xoay lệch vài ô
      while (check().solved) {
        const i = ctx.rng.int(0, N - 1);
        if (rot(mask[i], 1) !== mask[i]) turns[i]++;
      }
      tiles.forEach((t, i) => (t.firstChild.style.transform = `rotate(${turns[i] * 90}deg)`));
      update();
    });
  },
};
