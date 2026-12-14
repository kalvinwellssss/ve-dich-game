// Màu chữ đánh lừa: chữ tên màu được tô bằng 1 màu khác; chọn MÀU MỰC (hoặc NGHĨA khi luật đảo).
import { h } from '../core/dom.js';

const COLORS = [
  { name: 'Đỏ', hex: '#e53935' },
  { name: 'Xanh lá', hex: '#1fa956' },
  { name: 'Xanh dương', hex: '#1e6fe0' },
  { name: 'Vàng', hex: '#f6c106' },
  { name: 'Tím', hex: '#8e44ec' },
  { name: 'Cam', hex: '#ff7a1a' },
];

const P = [
  { n: 4, goal: 16, ms: 5000, flip: 0 },
  { n: 4, goal: 20, ms: 4000, flip: 0 },
  { n: 5, goal: 22, ms: 3600, flip: 0.3 },
  { n: 6, goal: 24, ms: 3200, flip: 0.35, btnColor: true },
  { n: 6, goal: 26, ms: 2900, flip: 0.4, btnColor: true, shuffle: true },
];

export default {
  id: 'mau-chu',
  name: 'Màu chữ lừa',
  icon: '🎨',
  cat: 'phan-xa',
  limits: [150, 160, 165, 170, 180],
  rules: (lv) =>
    P[lv - 1].flip
      ? 'Bấm ô cùng màu với màu của chữ, đừng đọc chữ. Khi biển đổi thành "Bấm CHỮ viết gì" thì chọn theo chữ.'
      : 'Bấm ô cùng màu với màu của chữ, đừng đọc chữ.',
  goal: (lv) => `đúng ${P[lv - 1].goal} câu, sai lùi 1`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    const cols = COLORS.slice(0, p.n);
    let order = cols.slice();
    let score = 0;
    let answer = null;
    let t0 = 0;
    let locked = true;
    let lastFlip = null;
    ctx.setGoal(0, p.goal);

    const rule = h('div', { class: 'mc-rule' });
    const word = h('div', { class: 'panel mc-word' });
    const bar = h('i');
    const timebar = h('div', { class: 'timebar' }, bar);
    const btns = h('div', { class: `mc-btns n${p.n}` });
    ctx.stage.replaceChildren(h('div', { class: 'g-wrap' }, rule, word, timebar, btns));

    // Luật "chọn màu": nút là ô màu, không chữ. Luật "chọn chữ": nút là chữ.
    const drawBtns = (flipped) => {
      btns.classList.toggle('words', flipped);
      btns.replaceChildren(
        ...order.map((c) => {
          let b;
          if (!flipped) {
            b = h('button', { class: 'choice mc-btn sw', type: 'button', style: { '--sw': c.hex }, 'aria-label': c.name });
          } else {
            const label = h('span', null, c.name);
            if (p.btnColor) label.style.color = ctx.rng.pick(cols.filter((x) => x !== c)).hex;
            b = h('button', { class: 'choice mc-btn', type: 'button' }, label);
          }
          b.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            judge(c, b);
          });
          return b;
        })
      );
    };

    const next = () => {
      const ink = ctx.rng.pick(cols);
      const meaning = ctx.rng.chance(0.2) ? ink : ctx.rng.pick(cols.filter((c) => c !== ink));
      const flipped = ctx.rng.chance(p.flip);
      rule.textContent = flipped ? 'Bấm CHỮ viết gì' : 'Bấm MÀU của chữ';
      rule.classList.toggle('flip', flipped);
      if (lastFlip !== null && lastFlip !== flipped) {
        rule.classList.remove('pulse');
        void rule.offsetWidth;
        rule.classList.add('pulse');
        ctx.sound('flip');
      }
      lastFlip = flipped;
      word.textContent = meaning.name.toUpperCase();
      word.style.color = ink.hex;
      answer = flipped ? meaning : ink;
      if (p.shuffle) order = ctx.rng.shuffle(cols.slice());
      drawBtns(flipped);
      t0 = performance.now();
      locked = false;
    };

    const add = (d) => {
      score = Math.max(0, score + d);
      ctx.setGoal(score, p.goal);
      if (score >= p.goal) ctx.win();
    };

    const judge = (c, b) => {
      if (locked) return;
      locked = true;
      if (c === answer) {
        ctx.good(b);
        add(1);
        ctx.after(150, next);
      } else {
        ctx.bad(b);
        ctx.toast(`Đáp án: ${answer.name}`, 800, 'bad');
        add(-1);
        ctx.after(700, next);
      }
    };

    ctx.loop(() => {
      if (locked) return;
      const k = 1 - (performance.now() - t0) / p.ms;
      bar.style.transform = `scaleX(${Math.max(0, k)})`;
      timebar.classList.toggle('low', k < 0.3);
      if (k <= 0) {
        locked = true;
        ctx.bad(word);
        ctx.toast(`Đáp án: ${answer.name}`, 800, 'bad');
        add(-1);
        ctx.after(700, next);
      }
    });
    next();
  },
};
