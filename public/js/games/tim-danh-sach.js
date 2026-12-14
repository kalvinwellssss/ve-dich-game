// Tìm theo danh sách: emoji rải khắp bàn, tìm đủ các món trong danh sách.
import { h } from '../core/dom.js';
import { rounds } from '../core/game-ctx.js';
import { emo, SHAPES, LOOKALIKE } from '../core/emoji.js';

const P = [
  { items: 36, targets: 5, rounds: 3 },
  { items: 54, targets: 6, rounds: 3 },
  { items: 72, targets: 6, rounds: 3, rot: 25 },
  { items: 90, targets: 7, rounds: 3, rot: 60, size: true },
  { items: 110, targets: 8, rounds: 3, rot: 180, size: true, lookalike: true },
];

export default {
  id: 'tim-danh-sach',
  name: 'Tìm đồ',
  icon: '📋',
  cat: 'quan-sat',
  limits: [120, 150, 180, 210, 240],
  rules: (lv) => 'Tìm và bấm các món có trong danh sách phía trên.' + (P[lv - 1].lookalike ? ' Có món na ná để đánh lừa.' : ''),
  goal: (lv) => `${P[lv - 1].rounds} bàn, mỗi bàn ${P[lv - 1].targets} món`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    let found = 0;
    ctx.setGoal(0, p.targets * p.rounds);
    let fit = () => {};
    ctx.onResize(() => fit());

    rounds(ctx, p.rounds, (bi, done) => {
      const rng = ctx.rng;
      let targets;
      let decoyPool = [...new Set(SHAPES)];
      const forced = [];
      if (p.lookalike) {
        const used = new Set();
        const pairs = [];
        for (const pr of rng.shuffle([...LOOKALIKE.mid, ...LOOKALIKE.hard.filter((x) => !/[\u{1F600}-\u{1F64F}]/u.test(x[0]))])) {
          if (pairs.length >= Math.min(5, p.targets)) break;
          if (used.has(pr[0]) || used.has(pr[1])) continue;
          used.add(pr[0]);
          used.add(pr[1]);
          pairs.push(rng.chance(0.5) ? pr : [pr[1], pr[0]]);
        }
        targets = pairs.map((x) => x[0]);
        forced.push(...pairs.map((x) => x[1])); // món na ná đặt sẵn trên bàn
      } else targets = [];
      const rest = rng.sample(
        decoyPool.filter((c) => !targets.includes(c) && !forced.includes(c)),
        p.targets - targets.length
      );
      targets.push(...rest);
      decoyPool = decoyPool.filter((c) => !targets.includes(c));
      const decoys = [...forced];
      while (decoys.length < p.items - p.targets) decoys.push(rng.pick(decoyPool));
      const all = rng.shuffle([...targets.map((ch) => ({ ch, target: true })), ...decoys.map((ch) => ({ ch, target: false }))]);

      const left = new Set(targets);
      const list = h('div', { class: 'td-list' });
      const field = h('div', { class: 'tl-field' });
      ctx.stage.replaceChildren(h('div', { class: 'g-wrap tl-wrap' }, list, field));

      const drawList = () =>
        list.replaceChildren(...targets.map((ch) => h('span', { class: `tl-want${left.has(ch) ? '' : ' got'}` }, emo(ch))));
      drawList();

      // vị trí: lưới chia ô theo đúng tỉ lệ vùng tìm (màn dọc thì nhiều hàng, màn ngang nhiều cột)
      // + lệch ngẫu nhiên trong ô để trông như rải tay mà không chồng lên nhau quá nhiều
      const est = ctx.size();
      const aspect = Math.max(0.35, Math.min(3, (est.w - 12) / Math.max(120, est.h - 110)));
      const want = Math.ceil(all.length * 1.12);
      const cols = Math.max(3, Math.round(Math.sqrt(want * aspect)));
      const rows = Math.ceil(want / cols);
      const slots = rng.shuffle([...Array(cols * rows).keys()]).slice(0, all.length);
      const place = all.map((it, k) => {
        const s = slots[k];
        return {
          ...it,
          x: ((s % cols) + rng.float(0.25, 0.75)) / cols,
          y: (Math.floor(s / cols) + rng.float(0.25, 0.75)) / rows,
          rot: p.rot ? rng.int(-p.rot, p.rot) : 0,
          sc: p.size ? rng.float(1, 1.3) : 1,
        };
      });

      const els = place.map((it) => {
        const im = emo(it.ch);
        const b = h('button', { class: 'tl-item', type: 'button' }, im);
        // chừa lề bằng nửa món lớn nhất để không món nào bị cắt ở mép
        b.style.left = `calc(var(--pad) + ${it.x.toFixed(4)} * (100% - 2 * var(--pad)))`;
        b.style.top = `calc(var(--pad) + ${it.y.toFixed(4)} * (100% - 2 * var(--pad)))`;
        b.style.transform = `translate(-50%, -50%) rotate(${it.rot}deg) scale(${it.sc})`;
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (it.target && left.has(it.ch)) {
            left.delete(it.ch);
            b.classList.add('got');
            ctx.good(null, 'pop');
            found++;
            ctx.setGoal(found, p.targets * p.rounds);
            drawList();
            if (!left.size) ctx.after(350, done);
          } else ctx.bad(b);
        });
        return b;
      });
      field.replaceChildren(...els);

      fit = () => {
        const { w, h: hh } = ctx.size();
        const fw = w - 12;
        const fh = Math.max(120, hh - list.offsetHeight - 22);
        field.style.width = `${fw}px`;
        field.style.height = `${fh}px`;
        // món nhỏ nhất vẫn từ 34px trở lên cho dễ bấm
        const it = Math.max(34, Math.min(56, Math.min(fw / cols, fh / rows) * 0.86));
        field.style.setProperty('--it', `${it.toFixed(1)}px`);
        field.style.setProperty('--pad', `${(it * (p.size ? 1.3 : 1) * 0.62).toFixed(1)}px`);
      };
      fit();
    });
  },
};
