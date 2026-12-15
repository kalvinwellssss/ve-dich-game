// Ghép mảnh vào khung: kéo các mảnh vào khung cho kín, chạm mảnh để xoay.
import { h } from '../core/dom.js';
import { rounds } from '../core/game-ctx.js';
import { neighbors } from '../core/grid-path.js';

const COLORS = ['#ff6b6b', '#ffd447', '#4fd69c', '#5db7ff', '#a98bff', '#ff8fb1', '#ff9f43', '#2ec4b6', '#c3e88d', '#f78fb3', '#74b9ff', '#e17055'];

const P = [
  { w: 4, h: 4, min: 3, max: 4, boards: 2 },
  { w: 5, h: 4, min: 3, max: 5, boards: 2 },
  { w: 5, h: 5, min: 3, max: 5, boards: 2 },
  { w: 6, h: 5, min: 4, max: 5, boards: 2 },
  { w: 6, h: 6, min: 4, max: 6, boards: 2 },
];

// Chia khung thành các mảnh liền khối, kích thước min..max
function partition(W, H, min, max, rng) {
  const N = W * H;
  for (let tries = 0; tries < 300; tries++) {
    const owner = new Array(N).fill(-1);
    const pieces = [];
    const freeNb = (i) => neighbors(i, W, H).filter((j) => owner[j] < 0).length;
    let left = N;
    while (left > 0) {
      let best = [];
      let bestK = 9;
      for (let i = 0; i < N; i++) {
        if (owner[i] >= 0) continue;
        const k = freeNb(i);
        if (k < bestK) {
          bestK = k;
          best = [i];
        } else if (k === bestK) best.push(i);
      }
      const start = rng.pick(best);
      const id = pieces.length;
      const target = rng.int(min, max);
      const cells = [start];
      owner[start] = id;
      while (cells.length < target) {
        const fr = [...new Set(cells.flatMap((c) => neighbors(c, W, H)).filter((j) => owner[j] < 0))];
        if (!fr.length) break;
        fr.sort((a, b) => freeNb(a) - freeNb(b));
        const pick = rng.chance(0.6) ? fr[0] : rng.pick(fr);
        owner[pick] = id;
        cells.push(pick);
      }
      left -= cells.length;
      pieces.push(cells);
    }
    // gộp mảnh quá nhỏ vào mảnh kề
    let ok = true;
    for (let id = 0; id < pieces.length; id++) {
      const cells = pieces[id];
      if (!cells.length || cells.length >= min) continue;
      const nbIds = [...new Set(cells.flatMap((c) => neighbors(c, W, H)).map((j) => owner[j]).filter((o) => o !== id))];
      const host = nbIds.find((o) => pieces[o].length + cells.length <= max + 1);
      if (host === undefined) {
        ok = false;
        break;
      }
      for (const c of cells) owner[c] = host;
      pieces[host].push(...cells);
      pieces[id] = [];
    }
    if (!ok) continue;
    const out = pieces.filter((c) => c.length);
    if (out.some((c) => c.length < min || c.length > max + 1)) continue;
    return out.map((cells) => normalize(cells.map((i) => [i % W, Math.floor(i / W)])));
  }
  return null;
}

function normalize(cells) {
  const mx = Math.min(...cells.map((c) => c[0]));
  const my = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
const rotateCW = (cells) => normalize(cells.map(([x, y]) => [-y, x]));
const dims = (cells) => [Math.max(...cells.map((c) => c[0])) + 1, Math.max(...cells.map((c) => c[1])) + 1];

export default {
  id: 'ghep-manh',
  name: 'Lấp khung',
  icon: '🟪',
  cat: 'logic',
  limits: [150, 200, 240, 270, 300],
  rules: 'Kéo các mảnh lấp kín khung. Bấm mảnh trong khay để xoay.',
  goal: (lv) => `${P[lv - 1].boards} khung ${P[lv - 1].w}×${P[lv - 1].h}`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    let fit = () => {};
    ctx.onResize(() => fit());

    rounds(ctx, p.boards, (bi, done) => {
      const W = p.w, H = p.h, N = W * H;
      let shapes = partition(W, H, p.min, p.max, ctx.rng);
      if (!shapes) shapes = partition(W, H, 2, p.max, ctx.rng);
      const pieces = ctx.rng.shuffle(shapes).map((cells, id) => {
        let c = cells;
        for (let k = ctx.rng.int(0, 3); k > 0; k--) c = rotateCW(c);
        return { id, cells: c, color: COLORS[id % COLORS.length], at: null, el: null };
      });
      const owner = new Array(N).fill(-1);
      let finished = false;
      let cell = 40;
      let tcell = 24;
      let tcellBase = 24;

      const board = h('div', { class: 'gm-board', style: { '--cols': W } });
      const bcells = Array.from({ length: N }, (_, i) => {
        const el = h('div', { class: 'gm-cell' });
        el.addEventListener('pointerdown', (e) => {
          if (owner[i] >= 0) startDrag(e, pieces[owner[i]], 'board', i);
        });
        return el;
      });
      board.replaceChildren(...bcells);
      const tray = h('div', { class: 'gm-tray' });
      const wrap = h('div', { class: 'gm-wrap' }, board, tray);
      ctx.stage.replaceChildren(wrap);

      fit = () => {
        const { w, h: hh } = ctx.size();
        const portrait = hh > w * 0.95;
        wrap.classList.toggle('portrait', portrait);
        const bw = portrait ? w - 20 : w * 0.56;
        const bh = portrait ? hh * 0.52 : hh - 20;
        cell = Math.floor(Math.min(bw / W, bh / H, 76));
        tcellBase = Math.max(14, Math.floor(cell * (portrait ? 0.5 : 0.58)));
        board.style.setProperty('--cell', `${cell}px`);
        if (portrait) {
          tray.style.width = `${w - 16}px`;
          tray.style.height = '';
          tray.style.maxHeight = `${hh - H * cell - 34}px`;
        } else {
          tray.style.width = `${Math.max(140, w - W * cell - 44)}px`;
          tray.style.maxHeight = `${hh - 16}px`;
        }
        fitTray();
      };
      // mảnh trong khay nhỏ dần tới khi khay chứa hết (màn thấp như điện thoại có thanh Safari)
      const fitTray = () => {
        tcell = tcellBase;
        tray.style.setProperty('--tc', `${tcell}px`);
        while (tcell > 14 && tray.scrollHeight > tray.clientHeight + 1) {
          tcell -= 2;
          tray.style.setProperty('--tc', `${tcell}px`);
        }
      };

      const pieceEl = (pc) => {
        const [dw, dh] = dims(pc.cells);
        const el = h('div', { class: 'gm-piece', style: { '--pw': dw, '--ph': dh } });
        for (const [x, y] of pc.cells) {
          el.append(h('i', { style: { gridColumn: x + 1, gridRow: y + 1, background: pc.color } }));
        }
        el.addEventListener('pointerdown', (e) => startDrag(e, pc, 'tray'));
        return el;
      };

      const drawTray = () => {
        tray.replaceChildren(
          ...pieces.filter((pc) => !pc.at).map((pc) => {
            pc.el = pieceEl(pc);
            return pc.el;
          })
        );
        fitTray();
      };
      const drawBoard = () => {
        bcells.forEach((el, i) => {
          const o = owner[i];
          el.style.background = o >= 0 ? pieces[o].color : '';
          el.classList.toggle('filled', o >= 0);
          // viền giữa các mảnh khác nhau
          if (o >= 0) {
            const x = i % W, y = Math.floor(i / W);
            const diff = (j) => j < 0 || owner[j] !== o;
            el.style.borderTopColor = diff(y > 0 ? i - W : -1) ? 'var(--ink)' : 'transparent';
            el.style.borderBottomColor = diff(y < H - 1 ? i + W : -1) ? 'var(--ink)' : 'transparent';
            el.style.borderLeftColor = diff(x > 0 ? i - 1 : -1) ? 'var(--ink)' : 'transparent';
            el.style.borderRightColor = diff(x < W - 1 ? i + 1 : -1) ? 'var(--ink)' : 'transparent';
          } else el.style.borderColor = '';
        });
      };

      const canPlace = (pc, gx, gy) =>
        pc.cells.every(([x, y]) => {
          const cx = gx + x, cy = gy + y;
          return cx >= 0 && cy >= 0 && cx < W && cy < H && owner[cy * W + cx] < 0;
        });
      const place = (pc, gx, gy) => {
        pc.at = [gx, gy];
        for (const [x, y] of pc.cells) owner[(gy + y) * W + gx + x] = pc.id;
      };
      const lift = (pc) => {
        if (!pc.at) return;
        for (let i = 0; i < N; i++) if (owner[i] === pc.id) owner[i] = -1;
        pc.at = null;
      };

      // ---- kéo thả
      let drag = null;
      const startDrag = (e, pc, from, boardIdx) => {
        if (finished || drag) return;
        e.preventDefault();
        let grab;
        if (from === 'tray') {
          const r = pc.el.getBoundingClientRect();
          grab = [Math.min(dims(pc.cells)[0] - 1, Math.floor((e.clientX - r.left) / tcell)), Math.min(dims(pc.cells)[1] - 1, Math.floor((e.clientY - r.top) / tcell))];
        } else {
          grab = [(boardIdx % W) - pc.at[0], Math.floor(boardIdx / W) - pc.at[1]];
        }
        drag = { pc, from, grab, x0: e.clientX, y0: e.clientY, moved: false, float: null, touch: e.pointerType === 'touch' };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      };
      const lift_y = () => (drag.touch ? cell * 0.9 : 0);
      const onMove = (e) => {
        if (!drag) return;
        if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 7) return;
        if (!drag.moved) {
          drag.moved = true;
          if (drag.from === 'board') {
            lift(drag.pc);
            drawBoard();
          } else drag.pc.el.classList.add('ghost');
          const [dw, dh] = dims(drag.pc.cells);
          const f = h('div', { class: 'gm-piece gm-float', style: { '--pw': dw, '--ph': dh, '--tc': `${cell}px` } });
          for (const [x, y] of drag.pc.cells) f.append(h('i', { style: { gridColumn: x + 1, gridRow: y + 1, background: drag.pc.color } }));
          document.body.append(f);
          drag.float = f;
          ctx.sound('select');
        }
        const left = e.clientX - (drag.grab[0] + 0.5) * cell;
        const top = e.clientY - (drag.grab[1] + 0.5) * cell - lift_y();
        drag.float.style.transform = `translate(${left}px, ${top}px)`;
        drag.left = left;
        drag.top = top;
        // gợi ý vị trí thả
        const br = board.getBoundingClientRect();
        const gx = Math.round((left - br.left - 3) / cell), gy = Math.round((top - br.top - 3) / cell);
        drag.float.classList.toggle('fits', canPlace(drag.pc, gx, gy));
      };
      const onUp = () => {
        if (!drag) return;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        const d = drag;
        drag = null;
        if (!d.moved) {
          if (d.from === 'tray') {
            d.pc.cells = rotateCW(d.pc.cells);
            ctx.sound('rotate');
          } else {
            lift(d.pc);
            ctx.sound('deselect');
          }
          drawBoard();
          drawTray();
          return;
        }
        d.float.remove();
        const br = board.getBoundingClientRect();
        const gx = Math.round((d.left - br.left - 3) / cell), gy = Math.round((d.top - br.top - 3) / cell);
        if (canPlace(d.pc, gx, gy)) {
          place(d.pc, gx, gy);
          ctx.sound('pop');
        } else ctx.sound('deselect');
        drawBoard();
        drawTray();
        if (owner.every((o) => o >= 0)) {
          finished = true;
          board.classList.add('solved');
          ctx.good(null, 'roundClear');
          ctx.after(700, done);
        }
      };
      ctx.onCleanup(() => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        drag?.float?.remove();
      });

      fit();
      drawTray();
      drawBoard();
    });
  },
};
