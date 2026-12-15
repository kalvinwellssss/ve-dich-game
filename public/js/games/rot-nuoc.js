// Rót nước phân màu: rót qua lại giữa các ống để mỗi ống chỉ còn 1 màu.
import { h } from '../core/dom.js';
import { rounds } from '../core/game-ctx.js';

const CAP = 4;
const COLORS = ['#e53935', '#1e5fd6', '#f6c106', '#15803d', '#8e44ec', '#ff7a1a', '#ff7eb6', '#3fd8f0', '#8d5a2b', '#a3e635', '#ffffff', '#111111'];

const P = [
  { colors: 4, empty: 2, boards: 2 },
  { colors: 5, empty: 2, boards: 2 },
  { colors: 7, empty: 2, boards: 1 },
  { colors: 9, empty: 2, boards: 1 },
  { colors: 10, empty: 2, boards: 1, hidden: true },
];

const key = (tubes) => tubes.map((t) => t.join('')).sort().join('|');
const top = (t) => t[t.length - 1];
const canPour = (a, b) => a.length > 0 && b.length < CAP && (b.length === 0 || top(b) === top(a));
function pour(tubes, i, j) {
  const a = tubes[i], b = tubes[j];
  const c = top(a);
  let moved = 0;
  while (a.length && top(a) === c && b.length < CAP) {
    b.push(a.pop());
    moved++;
  }
  return moved;
}
const solved = (tubes) => tubes.every((t) => t.length === 0 || (t.length === CAP && t.every((x) => x === t[0])));

// Tìm lời giải bằng DFS có nhớ, giới hạn số trạng thái (để chắc chắn đề giải được)
function solvable(start, limit = 60000) {
  const seen = new Set();
  const st = [start.map((t) => t.slice())];
  while (st.length) {
    const s = st.pop();
    if (solved(s)) return true;
    const k = key(s);
    if (seen.has(k)) continue;
    seen.add(k);
    if (seen.size > limit) return false;
    for (let i = 0; i < s.length; i++) {
      if (!s[i].length) continue;
      const uniform = s[i].every((x) => x === s[i][0]);
      for (let j = 0; j < s.length; j++) {
        if (i === j || !canPour(s[i], s[j])) continue;
        if (uniform && s[j].length === 0) continue; // rót ống đã thuần sang ống rỗng: vô ích
        const nx = s.map((t) => t.slice());
        pour(nx, i, j);
        st.push(nx);
      }
    }
  }
  return false;
}

function deal(p, rng) {
  for (let tries = 0; tries < 40; tries++) {
    const balls = [];
    for (let c = 0; c < p.colors; c++) for (let k = 0; k < CAP; k++) balls.push(c);
    const sh = rng.shuffle(balls);
    const tubes = [];
    for (let i = 0; i < p.colors; i++) tubes.push(sh.slice(i * CAP, i * CAP + CAP));
    for (let i = 0; i < p.empty; i++) tubes.push([]);
    // tránh ống đã thuần màu sẵn
    if (tubes.some((t) => t.length === CAP && t.every((x) => x === t[0]))) continue;
    if (solvable(tubes)) return tubes;
  }
  return null;
}

export default {
  id: 'rot-nuoc',
  name: 'Rót nước',
  icon: '🧪',
  cat: 'logic',
  // cộng thêm vài giây cho hoạt cảnh rót
  limits: [160, 215, 260, 300, 336], // 15/12/2026: ải khó giảm khoảng 5%: ải 5 thêm 5% thời gian
  rules: (lv) =>
    `Bấm 1 ống rồi bấm ống khác để rót. Chỉ rót được lên cùng màu hoặc vào ống rỗng.${P[lv - 1].hidden ? ' Lớp dưới bị che, rót bớt mới thấy.' : ''}`,
  goal: (lv) => `mỗi ống chỉ còn 1 màu${P[lv - 1].boards > 1 ? `, ${P[lv - 1].boards} bàn` : ''}`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let fit = () => {};
    ctx.onResize(() => fit());

    rounds(ctx, p.boards, (bi, done) => {
      const start = deal(p, ctx.rng) || deal({ ...p, colors: p.colors - 1 }, ctx.rng);
      let tubes = start.map((t) => t.slice());
      const revealed = start.map((t) => t.map((_, k) => !p.hidden || k === t.length - 1));
      const history = [];
      let sel = -1;
      let busy = false;
      let finished = false;
      let tw = 48;
      let th = 170;

      const row = h('div', { class: 'rn-tubes' });
      const undo = h('button', { class: 'btn small ghost', type: 'button' }, '↶ Hoàn tác');
      const reset = h('button', { class: 'btn small ghost', type: 'button' }, '⟲ Làm lại');
      ctx.stage.replaceChildren(h('div', { class: 'g-wrap' }, row, h('div', { class: 'g-tools' }, undo, reset)));

      // Dựng ống 1 lần, sau đó chỉ đổi chiều cao/màu từng lớp để có chuyển động mượt
      const views = tubes.map((_, i) => {
        const layers = [];
        for (let k = 0; k < CAP; k++) layers.push(h('i', { class: 'rn-layer' }));
        const liquid = h('span', { class: 'rn-liquid' }, layers);
        const el = h(
          'button',
          { class: 'rn-tube', type: 'button', 'aria-label': `Ống ${i + 1}` },
          h('span', { class: 'rn-glass' }, liquid, h('span', { class: 'rn-shine' })),
          h('span', { class: 'rn-lip' }),
          h('span', { class: 'rn-cork' })
        );
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          tap(i);
        });
        return { el, layers };
      });
      row.replaceChildren(...views.map((v) => v.el));

      fit = () => {
        const { w, h: hh } = ctx.size();
        const count = tubes.length;
        const perRow = w < 560 && count > 6 ? Math.ceil(count / 2) : count;
        const rowsN = Math.ceil(count / perRow);
        tw = Math.max(30, Math.min(58, Math.floor((w - 24) / perRow) - 14));
        th = Math.max(110, Math.min(tw * 3.5, (hh - 110) / rowsN - 34));
        row.style.setProperty('--tw', `${tw}px`);
        row.style.setProperty('--th', `${th}px`);
        row.style.setProperty('--per', perRow);
      };

      const paint = () => {
        tubes.forEach((t, i) => {
          const v = views[i];
          v.layers.forEach((el, k) => {
            const c = t[k];
            const filled = c !== undefined;
            const hidden = filled && !revealed[i][k];
            el.classList.toggle('on', filled);
            el.classList.toggle('hidden', hidden);
            el.classList.toggle('top', filled && k === t.length - 1);
            if (filled) el.style.setProperty('--c', COLORS[c]);
          });
          const full = t.length === CAP && t.every((x) => x === t[0]);
          v.el.classList.toggle('full', full);
          v.el.classList.toggle('sel', i === sel);
        });
      };

      const reveal = () => {
        for (let k = 0; k < tubes.length; k++) {
          if (tubes[k].length) revealed[k][tubes[k].length - 1] = true;
          for (let q = tubes[k].length; q < CAP; q++) revealed[k][q] = true;
        }
      };

      const afterPour = () => {
        busy = false;
        if (solved(tubes)) {
          finished = true;
          ctx.good(null, 'roundClear');
          ctx.after(700, done);
        }
      };

      // Ống nguồn bay tới trên miệng ống đích, nghiêng, dòng nước chảy xuống rồi quay về
      const pourAnim = (i, j, color) => {
        const src = views[i].el;
        const dst = views[j].el;
        const dir = dst.offsetLeft >= src.offsetLeft ? 1 : -1;
        const mouthX = dst.offsetLeft + tw / 2 - dir * tw * 0.1;
        const mouthY = dst.offsetTop - Math.max(14, tw * 0.35);
        const dx = mouthX - (src.offsetLeft + tw / 2);
        const dy = mouthY - src.offsetTop;
        src.classList.add('pouring');
        src.style.transform = `translate(${dx}px, ${dy}px) rotate(${dir * 72}deg)`;

        const len = tubes[j].length; // đã cập nhật sau khi rót
        const surface = dst.offsetTop + th - (th * 0.86 * len) / CAP;
        const sw = Math.max(5, tw * 0.2);
        const stream = h('span', {
          class: 'rn-stream',
          style: { left: `${mouthX - sw / 2}px`, top: `${mouthY}px`, width: `${sw}px`, height: `${Math.max(10, surface - mouthY)}px`, background: color },
        });
        ctx.after(210, () => {
          row.append(stream);
          ctx.sound('pour');
          paint();
        });
        ctx.after(560, () => stream.classList.add('end'));
        ctx.after(650, () => {
          stream.remove();
          src.style.transform = '';
          afterPour();
        });
        ctx.after(900, () => src.classList.remove('pouring'));
      };

      const tap = (i) => {
        if (finished || busy) return;
        const el = views[i].el;
        if (sel < 0) {
          if (!tubes[i].length) return;
          sel = i;
          ctx.sound('select');
          return paint();
        }
        if (sel === i) {
          sel = -1;
          ctx.sound('deselect');
          return paint();
        }
        if (!canPour(tubes[sel], tubes[i])) {
          ctx.bad(el);
          sel = tubes[i].length ? i : -1;
          return paint();
        }
        const from = sel;
        const color = COLORS[top(tubes[from])];
        history.push({ tubes: tubes.map((t) => t.slice()), revealed: revealed.map((r) => r.slice()) });
        pour(tubes, from, i);
        reveal();
        sel = -1;
        if (reduce) {
          ctx.sound('pour');
          paint();
          return afterPour();
        }
        busy = true;
        views[from].el.classList.remove('sel');
        pourAnim(from, i, color);
      };

      const restore = (h0) => {
        tubes = h0.tubes;
        h0.revealed.forEach((r, k) => (revealed[k] = r));
        sel = -1;
        paint();
      };
      undo.addEventListener('click', () => {
        if (finished || busy || !history.length) return;
        ctx.sound('deselect');
        restore(history.pop());
      });
      reset.addEventListener('click', () => {
        if (finished || busy || !history.length) return;
        const h0 = history[0];
        history.length = 0;
        ctx.sound('shuffle');
        restore(h0);
      });
      fit();
      paint();
    });
  },
};
