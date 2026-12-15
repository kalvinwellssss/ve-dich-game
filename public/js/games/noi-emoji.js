// Nối Emoji (bản gọn): nối 2 emoji giống nhau bằng đường tối đa 2 lần gấp khúc, ăn hết bàn là qua.
import { h } from '../core/dom.js';
import { emo, THEMES } from '../core/emoji.js';
import { Board, toLogicalGravity } from './onet-board.js';

const CHAOS = ['down', 'up', 'left', 'right', 'centerH', 'outH', 'centerV', 'outV', 'center'];
const P = [
  { rows: 6, cols: 8, types: 12, gravity: ['none'], shuffles: 3 },
  { rows: 7, cols: 10, types: 18, gravity: ['down', 'up', 'left', 'right'], shuffles: 3 },
  { rows: 8, cols: 12, types: 24, gravity: ['centerH', 'outH', 'centerV', 'outV'], shuffles: 3 },
  { rows: 9, cols: 14, types: 30, gravity: ['center', 'centerH', 'outV'], shuffles: 2 },
  { rows: 9, cols: 16, types: 40, gravity: 'chaos', shuffles: 2 },
];
const ARROW = { none: '', down: '⬇️', up: '⬆️', left: '⬅️', right: '➡️', centerH: '➡️⬅️', outH: '⬅️➡️', centerV: '⬇️⬆️', outV: '⬆️⬇️', center: '🎯' };
const GNAME = { none: 'Không dồn', down: 'Dồn xuống', up: 'Dồn lên', left: 'Dồn trái', right: 'Dồn phải', centerH: 'Dồn vào giữa (ngang)', outH: 'Dạt ra 2 bên', centerV: 'Dồn vào giữa (dọc)', outV: 'Dạt lên xuống', center: 'Dồn vào tâm' };

export default {
  id: 'noi-emoji',
  name: 'Nối emoji',
  icon: '🔗',
  cat: 'logic',
  limits: [180, 240, 270, 315, 315], // 15/12/2026: ải khó giảm khoảng 5%: ải 4–5 thêm 5% thời gian
  rules: (lv) =>
    'Bấm 2 emoji giống nhau để nối, đường nối gấp tối đa 2 lần.' +
    (lv === 1 ? '' : P[lv - 1].gravity === 'chaos' ? ' Nối xong các ô dồn về 1 hướng bất kỳ.' : ' Nối xong các ô dồn về 1 hướng.'),
  goal: (lv) => `nối hết ${(P[lv - 1].rows * P[lv - 1].cols) / 2} cặp, không có gợi ý`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    const rngFn = ctx.rng.fn();
    const chaos = p.gravity === 'chaos';
    const screenGravity = chaos ? null : ctx.rng.pick(p.gravity);
    const themes = ctx.level <= 3 ? THEMES.filter((t) => t.name !== 'Mặt cười') : THEMES;
    const theme = ctx.rng.pick(themes.filter((t) => new Set(t.emojis).size >= p.types));
    const kinds = ctx.rng.sample([...new Set(theme.emojis)], p.types);
    const totalPairs = (p.rows * p.cols) / 2;

    const isPortrait = () => {
      const { w, h: hh } = ctx.size();
      return hh > w * 1.05;
    };
    const logicalOf = (g) => toLogicalGravity(g, isPortrait());

    // Tạo bàn ít bị kẹt (dùng hướng dồn logic hiện tại; dạng chaos thì dùng danh sách)
    const genGravity = chaos ? CHAOS : logicalOf(screenGravity);
    const board = Board.generateSmart(p.types, genGravity, rngFn, chaos ? 20 : 40, p.rows, p.cols);

    let shuffles = p.shuffles;
    let cleared = 0;
    let sel = null;
    let busy = false;
    let prevChaos = null;
    let cell = 40;
    let margin = 24;
    const els = new Map(); // id -> element

    const area = h('div', { class: 'ne-area' });
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'ne-path');
    area.append(svg);
    const shufBtn = h('button', { class: 'btn small mint', type: 'button' });
    const gLabel = h('span', { class: 'ne-grav' });
    ctx.stage.replaceChildren(h('div', { class: 'g-wrap ne-wrap' }, area, h('div', { class: 'g-tools' }, gLabel, shufBtn)));
    ctx.setGoal(0, totalPairs);

    const tools = () => {
      shufBtn.textContent = `🔀 Đổi vị trí (${shuffles})`;
      shufBtn.disabled = shuffles <= 0;
      const g = chaos ? prevChaos : screenGravity;
      gLabel.textContent = chaos ? (g ? `Vừa dồn: ${ARROW[screenOf(g)]}` : 'Dồn: bất kỳ') : `${ARROW[g]} ${GNAME[g]}`;
    };
    // hướng logic → hướng trên màn hình (chỉ để hiện mũi tên)
    const screenOf = (lg) => {
      if (!isPortrait()) return lg;
      for (const s of Object.keys(ARROW)) if (toLogicalGravity(s, true) === lg) return s;
      return lg;
    };

    // toạ độ pixel tâm của ô logic (r, c); màn dọc thì chuyển vị
    const center = (r, c) => {
      const portrait = isPortrait();
      const [X, Y, nx, ny] = portrait ? [r, c, p.rows, p.cols] : [c, r, p.cols, p.rows];
      const f = (k, n) => (k === 0 ? margin / 2 : k === n + 1 ? margin + n * cell + margin / 2 : margin + (k - 1) * cell + cell / 2);
      return { x: f(X, nx), y: f(Y, ny) };
    };

    const fit = () => {
      const { w, h: hh } = ctx.size();
      const portrait = isPortrait();
      const [nx, ny] = portrait ? [p.rows, p.cols] : [p.cols, p.rows];
      // lề quanh bàn chỉ cần đủ cho đường nối vòng ra ngoài; bớt lề để ô to nhất có thể
      const availW = w - 6, availH = hh - 56;
      cell = Math.floor(Math.min(availW / (nx + 0.8), availH / (ny + 0.8), 76));
      margin = Math.round(cell * 0.4);
      area.style.width = `${nx * cell + margin * 2}px`;
      area.style.height = `${ny * cell + margin * 2}px`;
      area.style.setProperty('--cell', `${cell}px`);
      place(true);
      tools();
    };

    const place = (instant = false) => {
      const seen = new Set();
      for (const { r, c, tile } of board.tiles()) {
        seen.add(tile.id);
        let el = els.get(tile.id);
        if (!el) {
          el = h('button', { class: 'ne-tile', type: 'button' }, emo(kinds[tile.type]));
          el.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            tap(tile.id);
          });
          els.set(tile.id, el);
          area.append(el);
        }
        const { x, y } = center(r, c);
        if (instant) el.style.transition = 'none';
        el.style.transform = `translate(${x - cell / 2}px, ${y - cell / 2}px)`;
        if (instant) {
          void el.offsetWidth;
          el.style.transition = '';
        }
      }
      for (const [id, el] of els) {
        if (!seen.has(id)) {
          el.remove();
          els.delete(id);
        }
      }
    };

    const drawPath = (pts) => {
      const line = document.createElementNS(svgNS, 'polyline');
      line.setAttribute('points', pts.map(({ r, c }) => {
        const { x, y } = center(r, c);
        return `${x},${y}`;
      }).join(' '));
      line.style.strokeWidth = `${Math.max(4, cell * 0.12)}px`;
      svg.append(line);
      setTimeout(() => line.remove(), 320);
    };

    const select = (id, on) => els.get(id)?.classList.toggle('sel', on);

    const tap = (id) => {
      if (busy) return;
      const a = sel ? board.positionOf(sel) : null;
      const b = board.positionOf(id);
      if (!b) return;
      if (sel === id) {
        select(id, false);
        sel = null;
        ctx.sound('deselect');
        return;
      }
      if (!a) {
        sel = id;
        select(id, true);
        ctx.sound('select');
        return;
      }
      const path = board.findPath(a, b);
      if (!path) {
        const sameType = board.get(a.r, a.c).type === board.get(b.r, b.c).type;
        select(sel, false);
        sel = id;
        select(id, true);
        if (sameType) ctx.bad(els.get(id));
        else ctx.sound('select');
        return;
      }
      // ăn cặp
      busy = true;
      select(sel, false);
      const ea = els.get(sel), eb = els.get(id);
      ea.classList.add('gone');
      eb.classList.add('gone');
      sel = null;
      drawPath(path);
      ctx.sound('match');
      board.remove(a, b);
      cleared++;
      ctx.setGoal(cleared, totalPairs);
      setTimeout(() => {
        if (!ctx.alive) return;
        if (board.count() === 0) {
          place();
          ctx.sound('roundClear');
          ctx.after(400, () => ctx.win());
          return;
        }
        let g;
        if (chaos) {
          g = board.pickChaosGravity(CHAOS, prevChaos, rngFn);
          prevChaos = g;
        } else g = logicalOf(screenGravity);
        board.applyGravity(g);
        place();
        tools();
        busy = false;
        ensureMove();
      }, 200);
    };

    const ensureMove = () => {
      if (board.count() === 0 || board.findAnyMove()) return;
      busy = true;
      ctx.toast('Hết nước đi, tự đổi vị trí', 1200);
      ctx.after(700, () => {
        board.smartShuffle(chaos ? CHAOS : logicalOf(screenGravity), rngFn, 24);
        ctx.sound('shuffle');
        place();
        busy = false;
        ensureMove();
      });
    };

    shufBtn.addEventListener('click', () => {
      if (busy || shuffles <= 0) return;
      shuffles--;
      if (sel) select(sel, false);
      sel = null;
      board.smartShuffle(chaos ? CHAOS : logicalOf(screenGravity), rngFn, 24);
      ctx.sound('shuffle');
      place();
      tools();
    });

    ctx.onResize(fit);
    fit();
    ensureMove();
  },
};
