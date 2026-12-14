// Xếp hình: tranh cắt thành mảnh ghép có tai lồi lõm như puzzle thật, không có tranh mẫu.
// Kéo mảnh từ khay (dưới hoặc bên phải) lên khung: thả gần đúng chỗ thì mảnh tự khớp, sai thì bay về khay.
// Trên điện thoại có thể chạm 1 mảnh rồi chạm vào ô trên khung.
import { h } from '../core/dom.js';
import { rounds } from '../core/game-ctx.js';

const DIR = 'img/xep-hinh/';
const SIZES = [3, 4, 5, 6, 7]; // n × n mảnh theo mức
const TAB = 0.1; // độ lớn tai (theo cạnh ô)
const JIT = 0.035; // độ lệch ngẫu nhiên để mỗi tai một khác
const MARGIN = 0.36; // phần chừa quanh ô cho tai lồi ra
const SNAP = 0.38; // thả cách đúng chỗ dưới 38% cạnh ô thì hút vào

let listCache = null;
async function loadList() {
  if (listCache) return listCache;
  try {
    const r = await fetch(`${DIR}danh-sach.json`, { cache: 'no-cache' });
    const j = await r.json();
    if (Array.isArray(j) && j.length) listCache = j;
  } catch {
    /* dùng danh sách mặc định */
  }
  if (!listCache) listCache = Array.from({ length: 11 }, (_, i) => `${i + 1}.jpg`);
  return listCache;
}
function loadImage(src) {
  return new Promise((res) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
}
// Tranh dự phòng nếu không tải được ảnh nào
function fallbackImage() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 512;
  const g = cv.getContext('2d');
  const cols = ['#ff7eb6', '#ffd447', '#4fd69c', '#5ab0ff', '#a98bff', '#ff8a5c'];
  for (let i = 0; i < 40; i++) {
    g.fillStyle = cols[i % cols.length];
    g.beginPath();
    g.arc(Math.random() * 512, Math.random() * 512, 30 + Math.random() * 90, 0, Math.PI * 2);
    g.fill();
  }
  return cv;
}

// 1 cạnh có tai: tham số ngẫu nhiên → 10 điểm điều khiển (u dọc cạnh 0..1, v vuông góc)
function makeEdge(rng) {
  const j = () => rng.float(-JIT, JIT);
  const s = rng.chance(0.5) ? 1 : -1;
  const a = j() * 0.5, b = j(), c = j(), d = j(), e = j() * 0.5, t = TAB;
  return [
    [0, 0],
    [0.2, a],
    [0.5 + b + d, -t + c],
    [0.5 - t + b, t + c],
    [0.5 - 2 * t + b - d, 3 * t + c],
    [0.5 + 2 * t + b - d, 3 * t + c],
    [0.5 + t + b, t + c],
    [0.5 + b + d, -t + c],
    [0.8, e],
    [1, 0],
  ].map(([u, v]) => [u, v * s]);
}

// Đường viền mảnh (hàng r, cột q), toạ độ trong canvas của mảnh
function piecePath(r, q, n, c, m, H, V) {
  const path = new Path2D();
  const L = (gx, gy) => [(gx - q) * c + m, (gy - r) * c + m];
  const add = (pts, map, rev) => {
    const p = (rev ? pts.slice().reverse() : pts).map(([u, v]) => L(...map(u, v)));
    for (let i = 1; i < 10; i += 3) path.bezierCurveTo(...p[i], ...p[i + 1], ...p[i + 2]);
  };
  path.moveTo(...L(q, r));
  if (r === 0) path.lineTo(...L(q + 1, r));
  else add(H[r][q], (u, v) => [q + u, r + v], false);
  if (q === n - 1) path.lineTo(...L(q + 1, r + 1));
  else add(V[r][q + 1], (u, v) => [q + 1 + v, r + u], false);
  if (r === n - 1) path.lineTo(...L(q, r + 1));
  else add(H[r + 1][q], (u, v) => [q + u, r + 1 + v], true);
  if (q === 0) path.lineTo(...L(q, r));
  else add(V[r][q], (u, v) => [q + v, r + u], true);
  path.closePath();
  return path;
}

export default {
  id: 'xep-hinh',
  name: 'Xếp hình',
  icon: '🧩',
  cat: 'logic',
  limits: [120, 180, 240, 290, 320],
  rules: 'Kéo mảnh từ khay lên khung để ghép lại bức tranh. Thả gần đúng chỗ là mảnh tự khớp.',
  goal: (lv) => `ghép đủ ${SIZES[lv - 1] ** 2} mảnh, không có tranh mẫu`,

  mount(ctx) {
    const n = SIZES[ctx.level - 1];
    const N = n * n;
    ctx.stage.replaceChildren(h('p', { class: 'g-hint' }, 'Đang tải tranh…'));

    const pickImage = async () => {
      const list = await loadList();
      for (const name of ctx.rng.shuffle(list.slice()).slice(0, 3)) {
        const im = await loadImage(DIR + name);
        if (im) return im;
      }
      return fallbackImage();
    };

    const build = (img, done) => {
      // cạnh ngang H[r][q] (giữa hàng r-1 và r), cạnh dọc V[r][q] (giữa cột q-1 và q)
      const H = [], V = [];
      for (let r = 0; r < n; r++) {
        H.push([]);
        V.push([]);
        for (let q = 0; q < n; q++) {
          H[r].push(r > 0 ? makeEdge(ctx.rng) : null);
          V[r].push(q > 0 ? makeEdge(ctx.rng) : null);
        }
      }
      const pieces = [...Array(N).keys()].map((i) => ({
        r: Math.floor(i / n),
        q: i % n,
        placed: false,
        cv: h('canvas', { class: 'xh-pc' }),
      }));
      // thứ tự mảnh trong khay; đặt xong mảnh nào thì rút ra, các mảnh sau dồn lên
      const trayList = ctx.rng.shuffle(pieces.slice());
      let placedCount = 0;
      let finished = false;
      let sel = null;
      let drag = null;
      // c: cạnh ô trên khung, m: phần chừa cho tai, size: cạnh canvas 1 mảnh,
      // slot: cạnh 1 chỗ trong khay, tk: tỉ lệ thu nhỏ mảnh trong khay
      let c = 40, m = 14, size = 68, slot = 52, trayCols = 6, tk = 0.7;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      ctx.setGoal(0, N);

      const board = h('div', { class: 'xh-board' });
      const full = h('div', { class: 'xh-full' });
      const tray = h('div', { class: 'xh-tray' });
      const float = h('div', { class: 'xh-float' });
      const wrap = h('div', { class: 'g-wrap xh-wrap' }, board, tray);
      document.body.append(float);
      ctx.onCleanup(() => float.remove());
      board.append(full);
      ctx.stage.replaceChildren(wrap);
      full.style.backgroundImage = `url("${img instanceof HTMLImageElement ? img.src : img.toDataURL()}")`;

      const render = (pc) => {
        const cv = pc.cv;
        cv.width = Math.round(size * dpr);
        cv.height = Math.round(size * dpr);
        cv.style.width = cv.style.height = `${size}px`;
        const g = cv.getContext('2d');
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, size, size);
        const path = piecePath(pc.r, pc.q, n, c, m, H, V);
        g.save();
        g.clip(path);
        g.drawImage(img, m - pc.q * c, m - pc.r * c, n * c, n * c);
        // nổi khối nhẹ: sáng mép trên trái, tối mép dưới phải
        g.lineWidth = 3;
        g.translate(1.2, 1.2);
        g.strokeStyle = 'rgba(255,255,255,0.5)';
        g.stroke(path);
        g.translate(-2.4, -2.4);
        g.strokeStyle = 'rgba(0,0,0,0.28)';
        g.stroke(path);
        g.restore();
        g.lineWidth = 1.2;
        g.strokeStyle = 'rgba(29,26,47,0.7)';
        g.stroke(path);
      };

      const boardXY = (pc) => [pc.q * c - m, pc.r * c - m];
      const trayXY = (pc) => {
        const i = Math.max(0, trayList.indexOf(pc));
        const pad = (slot - size * tk) / 2;
        return [(i % trayCols) * slot + pad, Math.floor(i / trayCols) * slot + pad];
      };
      // Gắn mảnh vào đúng chỗ hiện tại của nó (khung hoặc khay), không hoạt cảnh
      const put = (pc) => {
        const cv = pc.cv;
        cv.classList.remove('lifted', 'flying');
        if (pc.placed) {
          const [x, y] = boardXY(pc);
          cv.style.transform = `translate(${x}px, ${y}px)`;
          if (cv.parentNode !== board) board.insertBefore(cv, full);
        } else {
          const [x, y] = trayXY(pc);
          cv.style.transform = `translate(${x}px, ${y}px) scale(${tk})`;
          if (cv.parentNode !== tray) tray.append(cv);
        }
      };
      // Các mảnh còn trong khay trượt nhẹ lấp chỗ trống
      const reflow = () => {
        tray.classList.add('reflow');
        for (const pc of trayList) {
          if (pc.cv.parentNode !== tray || drag?.pc === pc) continue;
          const [x, y] = trayXY(pc);
          pc.cv.style.transform = `translate(${x}px, ${y}px) scale(${tk})`;
        }
        ctx.after(360, () => tray.classList.remove('reflow'));
      };

      // Tìm bố cục cho khung to nhất mà khung + khay vẫn nằm gọn trong khung chơi.
      // "col": khung trên, khay dưới (màn dọc). "row": khung trái, khay phải (màn ngang).
      // Mọi số đo ở đây khớp đúng với số đo dùng khi dựng, nên không bao giờ tràn.
      const GAP = 12; // khoảng cách khung – khay (khớp CSS .xh-wrap gap)
      const TB = 4; // viền khay 2 bên
      const plan = (mode, cc, k, W, Hh, bw) => {
        const mm = Math.round(cc * MARGIN);
        const sz = cc + 2 * mm;
        const sl = Math.ceil(sz * k) + 4;
        const B = n * cc + 2 * bw;
        const room = mode === 'col' ? W : W - B - GAP;
        const cols = Math.min(N, Math.floor((room - TB) / sl));
        if (cols < 1) return null;
        const rows = Math.ceil(N / cols);
        const th = rows * sl + TB;
        if (mode === 'col' ? B > W || B + GAP + th > Hh : B > Hh || th > Hh) return null;
        return { mode, c: cc, k, m: mm, size: sz, slot: sl, cols, rows };
      };
      const layout = () => {
        const { w, h: hh } = ctx.size();
        const W = w - 12;
        const Hh = hh - 12;
        const bw = parseFloat(getComputedStyle(board).borderLeftWidth) || 3;
        let best = null, score = -1;
        for (const mode of ['col', 'row']) {
          for (const k of [0.75, 0.7, 0.65, 0.6, 0.55, 0.5, 0.45]) {
            for (let cc = 170; cc >= 12; cc--) {
              const p = plan(mode, cc, k, W, Hh, bw);
              if (!p) continue;
              const sc = cc * Math.sqrt(k) * (mode === 'col' ? 1.02 : 1);
              if (sc > score) {
                score = sc;
                best = p;
              }
              break;
            }
          }
        }
        best ||= plan('col', 12, 0.45, 1e6, 1e6, bw);
        ({ c, m, size, slot, k: tk } = best);
        trayCols = best.cols;
        wrap.classList.toggle('side', best.mode === 'row');
        board.style.setProperty('--S', `${n * c}px`);
        board.style.setProperty('--c', `${c}px`);
        // khay giữ nguyên cỡ suốt ải (đủ chỗ cho cả N mảnh) để khung không bị xô lệch khi khay vơi
        tray.style.width = `${trayCols * slot}px`;
        tray.style.height = `${best.rows * slot}px`;
        for (const pc of pieces) {
          render(pc);
          put(pc);
        }
      };

      const finish = () => {
        finished = true;
        setSel(null);
        board.classList.add('done');
        ctx.good(null, 'roundClear');
        ctx.after(1200, done);
      };

      // Bay từ vị trí đang thấy (toạ độ màn hình) tới chỗ của mảnh rồi gắn lại vào khung/khay
      const flyTo = (pc, fromX, fromY, fromK) => {
        const cv = pc.cv;
        float.append(cv);
        cv.classList.remove('flying');
        cv.classList.add('lifted');
        cv.style.transform = `translate(${fromX}px, ${fromY}px) scale(${fromK})`;
        void cv.offsetWidth;
        let tx, ty, k;
        if (pc.placed) {
          const br = board.getBoundingClientRect();
          const [x, y] = boardXY(pc);
          tx = br.left + board.clientLeft + x;
          ty = br.top + board.clientTop + y;
          k = 1;
        } else {
          const tr = tray.getBoundingClientRect();
          const [x, y] = trayXY(pc);
          tx = tr.left + tray.clientLeft + x;
          ty = tr.top + tray.clientTop + y;
          k = tk;
        }
        cv.classList.add('flying');
        cv.style.transform = `translate(${tx}px, ${ty}px) scale(${k})`;
        ctx.after(pc.placed ? 150 : 240, () => put(pc));
      };

      const placeNow = (pc, fromX, fromY, fromK) => {
        pc.placed = true;
        trayList.splice(trayList.indexOf(pc), 1);
        ctx.after(90, reflow);
        placedCount++;
        ctx.setGoal(placedCount, N);
        ctx.sound('snap');
        flyTo(pc, fromX, fromY, fromK);
        if (placedCount === N) ctx.after(220, finish);
      };

      const setSel = (pc) => {
        if (sel) sel.cv.classList.remove('sel');
        sel = pc;
        if (sel) sel.cv.classList.add('sel');
      };

      // ---- kéo thả
      const onMove = (e) => {
        if (!drag) return;
        if (!drag.moved) {
          if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
          drag.moved = true;
          setSel(null);
          float.append(drag.pc.cv);
          drag.pc.cv.classList.add('lifted');
          ctx.sound('select');
        }
        drag.left = e.clientX - drag.ox;
        drag.top = e.clientY - drag.oy - drag.lift;
        drag.pc.cv.style.transform = `translate(${drag.left}px, ${drag.top}px)`;
      };
      const stopListen = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };
      const onUp = () => {
        if (!drag) return;
        stopListen();
        const d = drag;
        drag = null;
        if (!d.moved) {
          // chạm (không kéo): chọn mảnh, rồi chạm lên khung để đặt
          setSel(sel === d.pc ? null : d.pc);
          ctx.sound(sel ? 'select' : 'deselect');
          return;
        }
        if (finished) return put(d.pc);
        const br = board.getBoundingClientRect();
        const cx = d.left + m - br.left - board.clientLeft;
        const cy = d.top + m - br.top - board.clientTop;
        if (Math.hypot(cx - d.pc.q * c, cy - d.pc.r * c) < c * SNAP) placeNow(d.pc, d.left, d.top, 1);
        else {
          ctx.sound('drop');
          flyTo(d.pc, d.left, d.top, 1);
        }
      };
      ctx.onCleanup(stopListen);

      for (const pc of pieces) {
        pc.cv.addEventListener('pointerdown', (e) => {
          if (finished || pc.placed || drag) return;
          e.preventDefault();
          const r = pc.cv.getBoundingClientRect();
          drag = {
            pc,
            x0: e.clientX,
            y0: e.clientY,
            ox: (e.clientX - r.left) / tk,
            oy: (e.clientY - r.top) / tk,
            lift: e.pointerType === 'mouse' ? 0 : Math.min(56, size * 0.45),
            moved: false,
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
          window.addEventListener('pointercancel', onUp);
        });
      }

      // Đã chọn 1 mảnh: chạm lên khung để đặt
      board.addEventListener('pointerdown', (e) => {
        if (finished || !sel || drag) return;
        e.preventDefault();
        const br = board.getBoundingClientRect();
        const x = e.clientX - br.left - board.clientLeft;
        const y = e.clientY - br.top - board.clientTop;
        const pc = sel;
        if (Math.floor(x / c) === pc.q && Math.floor(y / c) === pc.r) {
          const r = pc.cv.getBoundingClientRect();
          setSel(null);
          placeNow(pc, r.left, r.top, tk);
        } else {
          ctx.sound('drop');
          pc.cv.classList.remove('nope');
          void pc.cv.offsetWidth;
          pc.cv.classList.add('nope');
        }
      });
      tray.addEventListener('pointerdown', (e) => {
        if (e.target === tray && sel) {
          setSel(null);
          ctx.sound('deselect');
        }
      });

      ctx.onResize(() => {
        if (drag) {
          stopListen();
          if (drag.moved) put(drag.pc);
          drag = null;
        }
        layout();
      });
      layout();
    };

    pickImage().then((img) => {
      if (!ctx.alive) return;
      rounds(ctx, 1, (_, done) => build(img, done));
    });
  },
};
