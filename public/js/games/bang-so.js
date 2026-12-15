// Bảng số 1 đến N: bấm các số theo thứ tự tăng dần.
import { h } from '../core/dom.js';
import { rounds } from '../core/game-ctx.js';

const P = [
  { n: 4, boards: 3 },
  { n: 5, boards: 3 },
  { n: 5, boards: 3, tilt: true },
  { n: 6, boards: 2, tilt: true, reshuffle: 6 },
  { n: 7, boards: 2, tilt: true, reshuffle: 5 },
];

export default {
  id: 'bang-so',
  name: 'Bấm số',
  icon: '🔢',
  cat: 'phan-xa',
  limits: [150, 160, 165, 170, 189], // 15/12/2026: ải khó giảm khoảng 5%: ải 5 thêm 5% thời gian
  rules: (lv) => 'Bấm lần lượt 1, 2, 3… tới số cuối cùng.' + (P[lv - 1].reshuffle ? ` Cứ ${P[lv - 1].reshuffle} số là bàn xáo lại.` : ''),
  goal: (lv) => `xong ${P[lv - 1].boards} bàn`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    const N = p.n * p.n;
    let fit = () => {};
    ctx.onResize(() => fit());
    let doneTotal = 0;
    ctx.setGoal(0, N * p.boards);

    rounds(ctx, p.boards, (bi, done) => {
      let next = 1;
      let order = ctx.rng.shuffle(Array.from({ length: N }, (_, i) => i + 1));
      const label = h('b', null, '1');
      const grid = h('div', { class: 'g-grid', style: { '--cols': p.n } });
      ctx.stage.replaceChildren(h('div', { class: 'g-wrap' }, h('div', { class: 'bs-next' }, 'Tìm số ', label), grid));
      fit = () => grid.style.setProperty('--cell', `${ctx.cell(p.n, p.n, { gap: 6, max: 88, padH: 56 })}px`);
      fit();

      const draw = () => {
        grid.replaceChildren(
          ...order.map((v) => {
            const inner = h('span', null, v);
            if (p.tilt) inner.style.transform = `rotate(${ctx.rng.int(-35, 35)}deg)`;
            const b = h('button', { class: `tile bs-tile${v < next ? ' done' : ''}`, type: 'button' }, inner);
            b.addEventListener('pointerdown', (e) => {
              e.preventDefault();
              if (v < next) return;
              if (v !== next) return ctx.bad(b);
              next++;
              doneTotal++;
              ctx.setGoal(doneTotal, N * p.boards);
              b.classList.add('done');
              ctx.sound('tap');
              ctx.sparkle(b, 5);
              if (next > N) return done();
              label.textContent = next;
              if (p.reshuffle && (next - 1) % p.reshuffle === 0) {
                order = ctx.rng.shuffle(order);
                ctx.sound('swap');
                draw();
              }
            });
            return b;
          })
        );
      };
      draw();
    });
  },
};
