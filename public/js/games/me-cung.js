// Mê cung: kéo chấm tròn từ góc trên trái tới lá cờ ở góc dưới phải.
import { h } from '../core/dom.js';
import { rounds } from '../core/game-ctx.js';
import { makeCanvas, pointerPos } from '../core/canvas.js';

const U = 1, R = 2, D = 4, L = 8;
const P = [
  { n: 8, boards: 2 },
  { n: 10, boards: 2 },
  { n: 12, boards: 2 },
  { n: 14, boards: 2 },
  { n: 14, boards: 2, fog: 2.6 },
];

function makeMaze(n, rng) {
  const open = new Array(n * n).fill(0);
  const seen = new Array(n * n).fill(false);
  const st = [0];
  seen[0] = true;
  while (st.length) {
    const i = st[st.length - 1];
    const c = i % n, r = Math.floor(i / n);
    const opts = [];
    if (r > 0 && !seen[i - n]) opts.push([i - n, U, D]);
    if (c < n - 1 && !seen[i + 1]) opts.push([i + 1, R, L]);
    if (r < n - 1 && !seen[i + n]) opts.push([i + n, D, U]);
    if (c > 0 && !seen[i - 1]) opts.push([i - 1, L, R]);
    if (!opts.length) {
      st.pop();
      continue;
    }
    const [j, a, b] = rng.pick(opts);
    open[i] |= a;
    open[j] |= b;
    seen[j] = true;
    st.push(j);
  }
  return open;
}

export default {
  id: 'me-cung',
  name: 'Mê cung',
  icon: '🌀',
  cat: 'logic',
  limits: [120, 150, 190, 230, 270],
  rules: (lv) => 'Kéo chấm tròn theo lối trống tới lá cờ.' + (P[lv - 1].fog ? ' Mê cung tối, chỉ thấy quanh chấm.' : ''),
  goal: (lv) => `${P[lv - 1].boards} bàn ${P[lv - 1].n}×${P[lv - 1].n}`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    const n = p.n;
    const cv = makeCanvas(ctx, { aspect: 1, pad: 6, max: 680 });
    ctx.stage.replaceChildren(h('div', { class: 'g-wrap' }, cv.frame));
    cv.fit();

    rounds(ctx, p.boards, (bi, done) => {
      const open = makeMaze(n, ctx.rng);
      let me = 0;
      const exit = n * n - 1;
      const trail = new Set([0]);
      let dragging = false;
      let finished = false;
      let lastSound = 0;

      const move = (dir) => {
        if (!(open[me] & dir)) return false;
        me = dir === U ? me - n : dir === D ? me + n : dir === L ? me - 1 : me + 1;
        trail.add(me);
        return true;
      };
      const toward = (e) => {
        const { x, y } = pointerPos(cv.canvas, e);
        const s = cv.w / n;
        const tc = Math.max(0, Math.min(n - 1, Math.floor(x / s)));
        const tr = Math.max(0, Math.min(n - 1, Math.floor(y / s)));
        for (let guard = 0; guard < 2 * n; guard++) {
          const c = me % n, r = Math.floor(me / n);
          if (c === tc && r === tr) break;
          const dx = tc - c, dy = tr - r;
          const hx = dx > 0 ? R : L, vy = dy > 0 ? D : U;
          const order = Math.abs(dx) >= Math.abs(dy) ? [dx && hx, dy && vy] : [dy && vy, dx && hx];
          let moved = false;
          for (const d of order) if (d && move(d)) {
            moved = true;
            break;
          }
          if (!moved) break;
          const now = performance.now();
          if (now - lastSound > 70) {
            ctx.sound('tick');
            lastSound = now;
          }
        }
        if (me === exit && !finished) {
          finished = true;
          dragging = false;
          ctx.good(null, 'roundClear');
          ctx.after(600, () => {
            cleanup();
            done();
          });
        }
      };

      const onDown = (e) => {
        if (finished) return;
        e.preventDefault();
        dragging = true;
        cv.canvas.setPointerCapture?.(e.pointerId);
        toward(e);
      };
      const onMove = (e) => {
        if (!dragging || finished) return;
        toward(e);
      };
      const onUp = () => (dragging = false);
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

      let shown = { x: 0.5, y: 0.5 };
      const stopLoop = ctx.loop((dt) => {
        if (!ctx.alive) return false;
        const { g, w: W } = cv;
        const s = W / n;
        const tx = (me % n) + 0.5, ty = Math.floor(me / n) + 0.5;
        const k = Math.min(1, dt / 50);
        shown = { x: shown.x + (tx - shown.x) * k, y: shown.y + (ty - shown.y) * k };
        g.clearRect(0, 0, W, W);
        g.fillStyle = '#fffdf6';
        g.fillRect(0, 0, W, W);
        // vệt đã đi
        g.fillStyle = '#ffe9a8';
        for (const i of trail) g.fillRect((i % n) * s, Math.floor(i / n) * s, s, s);
        // đích
        g.font = `${Math.round(s * 0.72)}px system-ui`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('🏁', (n - 0.5) * s, (n - 0.45) * s);
        // tường
        g.strokeStyle = '#1d1a2f';
        g.lineWidth = Math.max(2, s * 0.12);
        g.lineCap = 'round';
        g.beginPath();
        for (let i = 0; i < n * n; i++) {
          const x = (i % n) * s, y = Math.floor(i / n) * s;
          if (!(open[i] & U)) {
            g.moveTo(x, y);
            g.lineTo(x + s, y);
          }
          if (!(open[i] & L)) {
            g.moveTo(x, y);
            g.lineTo(x, y + s);
          }
          if ((i % n) === n - 1 && !(open[i] & R)) {
            g.moveTo(x + s, y);
            g.lineTo(x + s, y + s);
          }
          if (Math.floor(i / n) === n - 1 && !(open[i] & D)) {
            g.moveTo(x, y + s);
            g.lineTo(x + s, y + s);
          }
        }
        g.stroke();
        // sương mù
        if (p.fog) {
          const cx = shown.x * s, cy = shown.y * s;
          const rad = p.fog * s;
          const grad = g.createRadialGradient(cx, cy, rad * 0.55, cx, cy, rad);
          grad.addColorStop(0, 'rgba(29,26,47,0)');
          grad.addColorStop(1, 'rgba(29,26,47,1)');
          g.fillStyle = grad;
          g.fillRect(0, 0, W, W);
          // vẫn thấy lá cờ
          g.fillText('🏁', (n - 0.5) * s, (n - 0.45) * s);
        }
        // chấm tròn
        g.beginPath();
        g.arc(shown.x * s, shown.y * s, s * 0.32, 0, Math.PI * 2);
        g.fillStyle = finished ? '#1fa956' : '#ff6b6b';
        g.fill();
        g.lineWidth = 2.5;
        g.strokeStyle = '#1d1a2f';
        g.stroke();
        if (finished) return false;
      });
      ctx.onCleanup(stopLoop);
    });
  },
};
