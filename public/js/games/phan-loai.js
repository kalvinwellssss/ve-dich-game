// Phân loại băng chuyền: emoji chạy trên băng chuyền, bấm đúng thùng trước khi rơi khỏi băng.
import { h } from '../core/dom.js';
import { emo, ANIMALS, FOODS, VEHICLES, SPORTS } from '../core/emoji.js';

const BINS = [
  { name: 'Con vật', list: ANIMALS, color: '#4fd69c' },
  { name: 'Đồ ăn', list: FOODS, color: '#ffd447' },
  { name: 'Xe cộ', list: VEHICLES, color: '#5db7ff' },
  { name: 'Thể thao', list: SPORTS.slice(0, 25), color: '#ff8fb1' },
];

const P = [
  { bins: 2, goal: 18, travel: 4600, gap: 1500 },
  { bins: 3, goal: 22, travel: 4000, gap: 1300 },
  { bins: 3, goal: 26, travel: 3300, gap: 1050 },
  { bins: 4, goal: 28, travel: 3000, gap: 950, swapEvery: 8 },
  { bins: 4, goal: 30, travel: 2600, gap: 820, swapEvery: 5 },
];

export default {
  id: 'phan-loai',
  name: 'Băng chuyền',
  icon: '📦',
  cat: 'phan-xa',
  limits: [150, 160, 165, 170, 180],
  rules: (lv) => 'Bấm thùng đúng loại cho món đi đầu (viền vàng) trước khi nó rơi.' + (P[lv - 1].swapEvery ? ' Thỉnh thoảng các thùng đổi chỗ.' : ''),
  goal: (lv) => `xếp đúng ${P[lv - 1].goal} món, sai hay để rơi đều lùi 1`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    let bins = BINS.slice(0, p.bins);
    let score = 0;
    let handled = 0;
    const items = []; // { el, bin, t0 }
    let nextSpawn = 0;
    ctx.setGoal(0, p.goal);

    const belt = h('div', { class: 'pl-belt run' }, h('div', { class: 'pl-end' }));
    const binRow = h('div', { class: 'pl-bins', style: { '--n': p.bins } });
    ctx.stage.replaceChildren(h('div', { class: 'g-wrap' }, belt, binRow));

    const drawBins = () => {
      binRow.replaceChildren(
        ...bins.map((b) => {
          const btn = h(
            'button',
            { class: 'pl-bin', type: 'button', style: { '--c': b.color } },
            h('span', null, b.name),
            h('span', { class: 'ex' }, b.list.slice(0, 3).map((ch) => emo(ch)))
          );
          btn.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            choose(b, btn);
          });
          return btn;
        })
      );
    };

    const front = () => items[0] || null;
    const markFront = () => items.forEach((it, i) => it.el.classList.toggle('front', i === 0));

    const add = (d) => {
      score = Math.max(0, score + d);
      ctx.setGoal(score, p.goal);
      if (score >= p.goal) ctx.win();
    };

    const afterHandled = () => {
      handled++;
      if (p.swapEvery && handled % p.swapEvery === 0) {
        bins = ctx.rng.shuffle(bins.slice());
        drawBins();
        ctx.sound('swap');
        ctx.toast('Thùng đổi chỗ!', 800);
      }
    };

    const choose = (b, btn) => {
      const it = front();
      if (!it) return;
      items.shift();
      it.el.remove();
      markFront();
      if (it.bin === b) {
        ctx.good(btn);
        add(1);
      } else {
        ctx.bad(btn);
        ctx.toast(`Phải là ${it.bin.name}`, 700, 'bad');
        add(-1);
      }
      afterHandled();
    };

    const spawn = (now) => {
      const bin = ctx.rng.pick(bins);
      const el = h('div', { class: 'pl-item' }, emo(ctx.rng.pick(bin.list)));
      belt.append(el);
      items.push({ el, bin, t0: now });
      markFront();
    };

    drawBins();
    ctx.loop((dt, now) => {
      if (now >= nextSpawn) {
        spawn(now);
        nextSpawn = now + p.gap * ctx.rng.float(0.85, 1.25);
      }
      const W = belt.clientWidth - 90;
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        const k = (now - it.t0) / p.travel;
        it.el.style.transform = `translateX(${Math.round(8 + k * W)}px)`;
        if (k >= 1) {
          items.splice(i, 1);
          it.el.remove();
          markFront();
          ctx.bad(belt);
          ctx.toast('Rơi mất rồi', 700, 'bad');
          add(-1);
          afterHandled();
        }
      }
    });
  },
};
