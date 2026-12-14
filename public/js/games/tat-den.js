// Tắt đèn: chạm 1 bóng sẽ đổi trạng thái bóng đó và 4 bóng sát cạnh; tắt hết đèn là xong.
import { h } from '../core/dom.js';
import { rounds } from '../core/game-ctx.js';

const P = [
  { n: 3, presses: 3, boards: 3 },
  { n: 4, presses: 5, boards: 3 },
  { n: 5, presses: 7, boards: 2 },
  { n: 5, presses: 10, boards: 2 },
  { n: 6, presses: 12, boards: 2 },
];

export default {
  id: 'tat-den',
  name: 'Tắt đèn',
  icon: '💡',
  cat: 'logic',
  limits: [120, 180, 240, 280, 300],
  rules: 'Bấm 1 bóng thì bóng đó và 4 bóng sát cạnh cùng đổi sáng tắt. Tắt hết là xong bàn.',
  goal: (lv) => `tắt hết đèn ở ${P[lv - 1].boards} bàn`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    const n = p.n;
    const N = n * n;
    let fit = () => {};
    ctx.onResize(() => fit());

    rounds(ctx, p.boards, (bi, done) => {
      const on = new Array(N).fill(false);
      const toggle = (arr, i) => {
        const r = Math.floor(i / n), c = i % n;
        arr[i] = !arr[i];
        if (r > 0) arr[i - n] = !arr[i - n];
        if (r < n - 1) arr[i + n] = !arr[i + n];
        if (c > 0) arr[i - 1] = !arr[i - 1];
        if (c < n - 1) arr[i + 1] = !arr[i + 1];
      };
      // bấm ngẫu nhiên từ bàn tắt hết → chắc chắn giải được
      do {
        on.fill(false);
        for (const i of ctx.rng.sample([...Array(N).keys()], p.presses)) toggle(on, i);
      } while (on.filter(Boolean).length < Math.min(3, N / 3));
      const start = on.slice();
      let finished = false;
      let taps = 0;

      const grid = h('div', { class: 'g-grid td-grid', style: { '--cols': n } });
      const info = h('p', { class: 'g-hint' });
      const reset = h('button', { class: 'btn small ghost', type: 'button' }, '⟲ Làm lại bàn này');
      ctx.stage.replaceChildren(h('div', { class: 'g-wrap' }, grid, h('div', { class: 'g-tools' }, info, reset)));
      fit = () => {
        grid.style.setProperty('--cell', `${ctx.cell(n, n, { gap: 8, max: 96, padH: 70, padW: 16 })}px`);
        grid.style.setProperty('--gap', '8px');
      };
      fit();

      // các ô sẽ đổi khi chạm ô i: chính nó + trên, dưới, trái, phải
      const cross = (i) => {
        const r = Math.floor(i / n), c = i % n;
        const out = [i];
        if (r > 0) out.push(i - n);
        if (r < n - 1) out.push(i + n);
        if (c > 0) out.push(i - 1);
        if (c < n - 1) out.push(i + 1);
        return out;
      };
      let aimed = [];
      const aim = (i) => {
        for (const k of aimed) cells[k].classList.remove('aim', 'aim-c');
        aimed = i == null ? [] : cross(i);
        aimed.forEach((k, j) => cells[k].classList.add('aim', ...(j === 0 ? ['aim-c'] : [])));
      };
      const flash = (i) => {
        for (const k of cross(i)) {
          const el = cells[k];
          el.classList.remove('flash');
          void el.offsetWidth;
          el.classList.add('flash');
        }
      };

      const cells = on.map((_, i) => {
        const el = h('button', { class: 'td-cell', type: 'button' });
        // rê chuột: thấy trước hình chữ thập sẽ đổi
        el.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && !finished && aim(i));
        el.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && aim(null));
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (finished) return;
          toggle(on, i);
          taps++;
          ctx.sound('tap');
          flash(i);
          paint();
          if (!on.some(Boolean)) {
            finished = true;
            aim(null);
            ctx.good(null, 'roundClear');
            ctx.after(600, done);
          }
        });
        return el;
      });
      grid.replaceChildren(...cells);

      const paint = () => {
        cells.forEach((el, i) => el.classList.toggle('on', on[i]));
        info.textContent = `Còn ${on.filter(Boolean).length} đèn, đã bấm ${taps} lần`;
      };
      reset.addEventListener('click', () => {
        if (finished) return;
        start.forEach((v, i) => (on[i] = v));
        taps = 0;
        ctx.sound('shuffle');
        paint();
      });
      paint();
    });
  },
};
