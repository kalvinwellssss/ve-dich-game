// Nối màu: nối từng cặp chấm cùng màu bằng đường đi, các đường không cắt nhau và phải phủ kín bảng.
import { h } from '../core/dom.js';
import { rounds } from '../core/game-ctx.js';
import { makeCanvas, pointerPos } from '../core/canvas.js';
import { hamiltonPath, adjacent, pos } from '../core/grid-path.js';

const COLORS = ['#e53935', '#1e6fe0', '#1fa956', '#f6c106', '#ff7a1a', '#8e44ec', '#00b5c8', '#ff5fa2', '#8d5a2b', '#5c6bc0'];

const P = [
  { n: 5, k: 4, boards: 2 },
  { n: 6, k: 5, boards: 2 },
  { n: 7, k: 6, boards: 2 },
  { n: 8, k: 7, boards: 2 },
  { n: 9, k: 8, boards: 2 },
];

// Cắt đường Hamilton thành k đoạn, mỗi đoạn dài ít nhất 3 ô
function makePuzzle(n, k, rng) {
  const path = hamiltonPath(n, n, rng);
  const N = n * n;
  for (let tries = 0; tries < 200; tries++) {
    const cuts = rng.sample([...Array(N - 1).keys()].map((x) => x + 1), k - 1).sort((a, b) => a - b);
    const bounds = [0, ...cuts, N];
    let ok = true;
    for (let i = 0; i < k; i++) if (bounds[i + 1] - bounds[i] < 3) ok = false;
    if (!ok) continue;
    const segs = [];
    for (let i = 0; i < k; i++) segs.push(path.slice(bounds[i], bounds[i + 1]));
    return segs.map((s) => [s[0], s[s.length - 1]]);
  }
  return makePuzzle(n, k, rng);
}

export default {
  id: 'noi-mau',
  name: 'Nối màu',
  icon: '🌈',
  cat: 'logic',
  limits: [150, 200, 240, 280, 300],
  rules: 'Kéo nối các chấm cùng màu. Đường không được cắt nhau và phải phủ kín bàn.',
  goal: (lv) => `${P[lv - 1].boards} bàn ${P[lv - 1].n}×${P[lv - 1].n}`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    const n = p.n;
    const N = n * n;
    const cv = makeCanvas(ctx, { aspect: 1, pad: 6, reserveH: 34, max: 620 });
    const hint = h('p', { class: 'g-hint' });
    ctx.stage.replaceChildren(h('div', { class: 'g-wrap' }, cv.frame, hint));
    cv.fit();

    rounds(ctx, p.boards, (bi, done) => {
      const ends = makePuzzle(n, p.k, ctx.rng);
      const dotColor = new Array(N).fill(-1);
      ends.forEach(([a, b], c) => {
        dotColor[a] = c;
        dotColor[b] = c;
      });
      const paths = ends.map(() => []);
      let active = -1;
      let finished = false;

      const owner = (i) => paths.findIndex((pa) => pa.includes(i));
      const complete = (c) => {
        const pa = paths[c];
        return pa.length >= 2 && dotColor[pa[0]] === c && dotColor[pa[pa.length - 1]] === c && pa[0] !== pa[pa.length - 1];
      };
      const status = () => {
        const filled = new Set(paths.flat()).size;
        const linked = ends.filter((_, c) => complete(c)).length;
        hint.textContent = `Đã nối ${linked}/${p.k} màu, phủ ${Math.round((filled / N) * 100)}% bàn`;
        return { filled, linked };
      };

      const cellAt = (e) => {
        const { x, y } = pointerPos(cv.canvas, e);
        const s = cv.w / n;
        const c = Math.floor(x / s), r = Math.floor(y / s);
        if (c < 0 || r < 0 || c >= n || r >= n) return -1;
        return r * n + c;
      };

      const extend = (x) => {
        const pa = paths[active];
        const last = pa[pa.length - 1];
        if (x === last) return;
        const at = pa.indexOf(x);
        if (at >= 0) {
          pa.length = at + 1; // lùi lại
          return;
        }
        if (!adjacent(last, x, n)) return;
        if (complete(active)) return; // đã nối xong, chỉ được lùi
        if (dotColor[x] >= 0 && dotColor[x] !== active) return;
        const o = owner(x);
        if (o >= 0 && o !== active) {
          const k = paths[o].indexOf(x);
          paths[o].length = k; // cắt đường màu khác
        }
        pa.push(x);
        if (dotColor[x] === active) ctx.sound('match');
      };

      // Đi từng bước theo hướng con trỏ (vuốt nhanh vẫn không bỏ ô)
      const stepTo = (x) => {
        for (let guard = 0; guard < 2 * n; guard++) {
          const pa = paths[active];
          const last = pa[pa.length - 1];
          if (last === x) return;
          if (pa.includes(x) || adjacent(last, x, n)) return extend(x);
          const [lc, lr] = pos(last, n);
          const [xc, xr] = pos(x, n);
          const dc = Math.sign(xc - lc), dr = Math.sign(xr - lr);
          const tries = Math.abs(xc - lc) >= Math.abs(xr - lr) ? [[dc, 0], [0, dr]] : [[0, dr], [dc, 0]];
          let moved = false;
          for (const [a, b] of tries) {
            if (!a && !b) continue;
            const nx = (lr + b) * n + (lc + a);
            extend(nx);
            const pb = paths[active];
            if (pb[pb.length - 1] === nx) {
              moved = true;
              break;
            }
          }
          if (!moved) return;
        }
      };

      const onDown = (e) => {
        if (finished) return;
        e.preventDefault();
        const x = cellAt(e);
        if (x < 0) return;
        if (dotColor[x] >= 0) {
          active = dotColor[x];
          // bắt đầu lại từ chấm này
          for (let c = 0; c < paths.length; c++) if (c !== active && paths[c].includes(x)) paths[c].length = paths[c].indexOf(x);
          paths[active] = [x];
          ctx.sound('tap');
        } else {
          const o = owner(x);
          if (o < 0) return;
          active = o;
          paths[o].length = paths[o].indexOf(x) + 1;
        }
        cv.canvas.setPointerCapture?.(e.pointerId);
        draw();
      };
      const onMove = (e) => {
        if (active < 0 || finished) return;
        const x = cellAt(e);
        if (x < 0) return;
        stepTo(x);
        draw();
      };
      const onUp = () => {
        if (active < 0) return;
        active = -1;
        const { filled, linked } = status();
        draw();
        if (linked === p.k && filled === N) {
          finished = true;
          ctx.good(null, 'roundClear');
          ctx.after(500, () => {
            cleanup();
            done();
          });
        } else if (linked === p.k) {
          ctx.toast('Phải phủ kín mọi ô!', 1100);
        }
      };
      cv.canvas.addEventListener('pointerdown', onDown);
      cv.canvas.addEventListener('pointermove', onMove);
      cv.canvas.addEventListener('pointerup', onUp);
      cv.canvas.addEventListener('pointercancel', onUp);
      const cleanup = () => {
        cv.canvas.removeEventListener('pointerdown', onDown);
        cv.canvas.removeEventListener('pointermove', onMove);
        cv.canvas.removeEventListener('pointerup', onUp);
        cv.canvas.removeEventListener('pointercancel', onUp);
      };
      ctx.onCleanup(cleanup);

      const draw = () => {
        const { g, w: W } = cv;
        const s = W / n;
        g.clearRect(0, 0, W, W);
        g.fillStyle = '#fffdf6';
        g.fillRect(0, 0, W, W);
        // ô đã phủ: tô nhạt
        paths.forEach((pa, c) => {
          g.fillStyle = COLORS[c] + '33';
          for (const i of pa) {
            const [x, y] = pos(i, n);
            g.fillRect(x * s, y * s, s, s);
          }
        });
        // lưới
        g.strokeStyle = 'rgba(29,26,47,.18)';
        g.lineWidth = 1;
        for (let k = 1; k < n; k++) {
          g.beginPath();
          g.moveTo(k * s, 0);
          g.lineTo(k * s, W);
          g.moveTo(0, k * s);
          g.lineTo(W, k * s);
          g.stroke();
        }
        // đường
        g.lineCap = 'round';
        g.lineJoin = 'round';
        paths.forEach((pa, c) => {
          if (pa.length < 2) return;
          g.strokeStyle = COLORS[c];
          g.lineWidth = s * 0.34;
          g.beginPath();
          pa.forEach((i, k) => {
            const [x, y] = pos(i, n);
            const px = (x + 0.5) * s, py = (y + 0.5) * s;
            if (k === 0) g.moveTo(px, py);
            else g.lineTo(px, py);
          });
          g.stroke();
        });
        // chấm
        ends.forEach(([a, b], c) => {
          for (const i of [a, b]) {
            const [x, y] = pos(i, n);
            g.beginPath();
            g.arc((x + 0.5) * s, (y + 0.5) * s, s * 0.34, 0, Math.PI * 2);
            g.fillStyle = COLORS[c];
            g.fill();
            g.lineWidth = 2.5;
            g.strokeStyle = '#1d1a2f';
            g.stroke();
            if (complete(c)) {
              g.beginPath();
              g.arc((x + 0.5) * s, (y + 0.5) * s, s * 0.12, 0, Math.PI * 2);
              g.fillStyle = '#fff';
              g.fill();
            }
          }
        });
      };
      cv.onfit = draw;
      status();
      draw();
    });
  },
};
