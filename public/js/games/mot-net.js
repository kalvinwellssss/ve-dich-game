// Một nét vẽ: từ ô xuất phát, kéo 1 đường đi qua TẤT CẢ ô trắng, mỗi ô đúng 1 lần.
import { h } from '../core/dom.js';
import { rounds } from '../core/game-ctx.js';
import { makeCanvas, pointerPos } from '../core/canvas.js';
import { hamiltonPath, adjacent, pos } from '../core/grid-path.js';

const P = [
  { n: 4, block: 1, boards: 3, showEnd: true },
  { n: 5, block: 2, boards: 3, showEnd: true },
  { n: 6, block: 3, boards: 2 },
  { n: 7, block: 4, boards: 2 },
  { n: 8, block: 5, boards: 2 },
];

function makePuzzle(n, block, rng) {
  const path = hamiltonPath(n, n, rng);
  // bỏ vài ô ở 2 đầu đường → thành ô chặn
  const a = rng.int(0, block);
  const b = block - a;
  const keep = path.slice(a, path.length - b);
  const blocked = new Set([...path.slice(0, a), ...path.slice(path.length - b)]);
  return { start: keep[0], end: keep[keep.length - 1], blocked, size: keep.length };
}

export default {
  id: 'mot-net',
  name: 'Một nét',
  icon: '✏️',
  cat: 'logic',
  limits: [120, 160, 200, 240, 280],
  rules: (lv) => 'Từ chấm tròn, kéo 1 nét đi qua hết ô trắng, mỗi ô 1 lần.' + (P[lv - 1].showEnd ? ' Ngôi sao là điểm cuối.' : ''),
  goal: (lv) => `${P[lv - 1].boards} bàn ${P[lv - 1].n}×${P[lv - 1].n}`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    const n = p.n;
    const cv = makeCanvas(ctx, { aspect: 1, pad: 6, reserveH: 34, max: 600 });
    const info = h('p', { class: 'g-hint' });
    ctx.stage.replaceChildren(h('div', { class: 'g-wrap' }, cv.frame, info));
    cv.fit();

    rounds(ctx, p.boards, (bi, done) => {
      const pz = makePuzzle(n, p.block, ctx.rng);
      let path = [pz.start];
      let drawing = false;
      let finished = false;

      const cellAt = (e) => {
        const { x, y } = pointerPos(cv.canvas, e);
        const s = cv.w / n;
        const c = Math.floor(x / s), r = Math.floor(y / s);
        if (c < 0 || r < 0 || c >= n || r >= n) return -1;
        return r * n + c;
      };
      const tryStep = (x) => {
        const last = path[path.length - 1];
        if (x === last) return true;
        const at = path.indexOf(x);
        if (at >= 0) {
          path.length = at + 1;
          return true;
        }
        if (!adjacent(last, x, n) || pz.blocked.has(x)) return false;
        path.push(x);
        ctx.sound('tap');
        return true;
      };
      const stepTo = (x) => {
        for (let guard = 0; guard < 2 * n; guard++) {
          const last = path[path.length - 1];
          if (last === x) return;
          if (path.includes(x) || adjacent(last, x, n)) return void tryStep(x);
          const [lc, lr] = pos(last, n);
          const [xc, xr] = pos(x, n);
          const dc = Math.sign(xc - lc), dr = Math.sign(xr - lr);
          const order = Math.abs(xc - lc) >= Math.abs(xr - lr) ? [[dc, 0], [0, dr]] : [[0, dr], [dc, 0]];
          let moved = false;
          for (const [a, b] of order) {
            if (!a && !b) continue;
            const nx = (lr + b) * n + (lc + a);
            if (tryStep(nx) && path[path.length - 1] === nx) {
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
        const at = path.indexOf(x);
        if (at >= 0) {
          path.length = at + 1;
          drawing = true;
        } else if (adjacent(path[path.length - 1], x, n)) {
          drawing = true;
          tryStep(x);
        } else return;
        cv.canvas.setPointerCapture?.(e.pointerId);
        draw();
      };
      const onMove = (e) => {
        if (!drawing || finished) return;
        const x = cellAt(e);
        if (x < 0) return;
        stepTo(x);
        draw();
        if (path.length === pz.size) win();
      };
      const onUp = () => {
        drawing = false;
        if (path.length === pz.size) win();
      };
      const win = () => {
        if (finished) return;
        finished = true;
        drawing = false;
        draw();
        ctx.good(null, 'roundClear');
        ctx.after(600, () => {
          cleanup();
          done();
        });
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
        const inPath = new Set(path);
        for (let i = 0; i < n * n; i++) {
          const [x, y] = pos(i, n);
          if (pz.blocked.has(i)) {
            g.fillStyle = '#2b2740';
            g.fillRect(x * s, y * s, s, s);
            g.strokeStyle = 'rgba(255,255,255,.12)';
            g.lineWidth = 2;
            g.beginPath();
            g.moveTo(x * s + 6, y * s + 6);
            g.lineTo(x * s + s - 6, y * s + s - 6);
            g.moveTo(x * s + s - 6, y * s + 6);
            g.lineTo(x * s + 6, y * s + s - 6);
            g.stroke();
          } else {
            g.fillStyle = inPath.has(i) ? (finished ? '#c9f5de' : '#fff3c4') : '#fffdf6';
            g.fillRect(x * s, y * s, s, s);
          }
        }
        g.strokeStyle = 'rgba(29,26,47,.2)';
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
        g.strokeStyle = finished ? '#1fa956' : '#ff6b6b';
        g.lineWidth = s * 0.26;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.beginPath();
        path.forEach((i, k) => {
          const [x, y] = pos(i, n);
          if (k === 0) g.moveTo((x + 0.5) * s, (y + 0.5) * s);
          else g.lineTo((x + 0.5) * s, (y + 0.5) * s);
        });
        if (path.length === 1) {
          const [x, y] = pos(path[0], n);
          g.lineTo((x + 0.5) * s + 0.01, (y + 0.5) * s);
        }
        g.stroke();
        // điểm đầu
        const [sx, sy] = pos(pz.start, n);
        g.beginPath();
        g.arc((sx + 0.5) * s, (sy + 0.5) * s, s * 0.3, 0, Math.PI * 2);
        g.fillStyle = '#1d1a2f';
        g.fill();
        if (p.showEnd) {
          const [ex, ey] = pos(pz.end, n);
          g.font = `${Math.round(s * 0.5)}px system-ui`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText('⭐', (ex + 0.5) * s, (ey + 0.55) * s);
        }
        info.textContent = `Đã đi ${path.length}/${pz.size} ô`;
      };
      cv.onfit = draw;
      draw();
    });
  },
};
