// Đèn xanh đèn đỏ: đèn xanh thì bấm thật nhanh, đèn khác thì đứng yên.
import { h } from '../core/dom.js';

const GREEN = '#22c55e';
const RED = '#ef4444';
// Màu đánh lừa: ải càng khó càng gần màu xanh
const DECOYS = [[], [], ['#f5c518'], ['#f5c518', '#2ec4b6'], ['#2ec4b6', '#7bd35a', '#f5c518']];

// 15/12/2026: ải khó giảm khoảng 5% (ải 5: 22 → 21 lần bấm đúng)
const P = [
  { goal: 12, win: 1000, red: 0.3, decoy: 0, missPenalty: 0, flicker: 0 },
  { goal: 15, win: 820, red: 0.3, decoy: 0, missPenalty: 0, flicker: 0 },
  { goal: 18, win: 680, red: 0.25, decoy: 0.15, missPenalty: 1, flicker: 0 },
  { goal: 20, win: 580, red: 0.22, decoy: 0.2, missPenalty: 1, flicker: 0.15 },
  { goal: 21, win: 470, red: 0.2, decoy: 0.25, missPenalty: 1, flicker: 0.2 },
];

export default {
  id: 'den-xanh-do',
  name: 'Đèn xanh',
  icon: '🚦',
  cat: 'phan-xa',
  limits: [150, 160, 165, 170, 180],
  rules: (lv) => `Đèn xanh lá thì bấm thật nhanh. Đèn ${P[lv - 1].decoy ? 'màu khác' : 'đỏ'} thì đừng bấm.`,
  goal: (lv) => `bấm đúng ${P[lv - 1].goal} lần, bấm nhầm${P[lv - 1].missPenalty ? ' hay bỏ lỡ' : ''} lùi 1`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    const decoys = DECOYS[ctx.level - 1];
    let score = 0;
    let phase = 'wait'; // wait | show | pause
    let color = null;
    let shownAt = 0;
    let timer = null;
    ctx.setGoal(0, p.goal);

    const lamp = h('div', { class: 'dx-lamp' });
    const msg = h('div', { class: 'dx-msg' }, 'Chờ đèn…');
    const box = h('div', { class: 'dx-box' }, h('div', { class: 'dx-housing' }, lamp), msg);
    ctx.stage.replaceChildren(box);
    const fit = () => {
      const { w, h: hh } = ctx.size();
      box.style.setProperty('--lamp', `${Math.max(120, Math.min(w * 0.55, hh - 170, 300))}px`);
    };
    fit();
    ctx.onResize(fit);

    const add = (d) => {
      score = Math.max(0, score + d);
      ctx.setGoal(score, p.goal);
      if (score >= p.goal) ctx.win();
    };

    const setLamp = (c) => {
      lamp.style.background = c || '#46415c';
      lamp.style.boxShadow = c ? `0 0 0 6px ${c}55, 0 0 40px ${c}` : 'none';
    };

    const schedule = () => {
      phase = 'wait';
      color = null;
      setLamp(null);
      const delay = ctx.rng.int(700, 2200);
      if (p.flicker && ctx.rng.chance(p.flicker)) {
        // nháy trắng một cái để dụ bấm sớm
        ctx.after(ctx.rng.int(250, delay - 300), () => {
          if (phase !== 'wait') return;
          setLamp('#ffffff');
          ctx.after(110, () => phase === 'wait' && setLamp(null));
        });
      }
      clearTimeout(timer);
      timer = ctx.after(delay, show);
    };

    const show = () => {
      const r = ctx.rng.next();
      if (r < p.red) color = RED;
      else if (r < p.red + p.decoy && decoys.length) color = ctx.rng.pick(decoys);
      else color = GREEN;
      phase = 'show';
      shownAt = performance.now();
      setLamp(color);
      msg.textContent = '';
      const stay = color === GREEN ? p.win : ctx.rng.int(700, 1100);
      timer = ctx.after(stay, () => {
        if (phase !== 'show') return;
        if (color === GREEN) {
          msg.textContent = 'Chậm quá';
          if (p.missPenalty) {
            ctx.bad(lamp);
            add(-p.missPenalty);
          }
        } else msg.textContent = 'Giỏi, không bấm';
        schedule();
      });
    };

    ctx.listen(box, 'pointerdown', (e) => {
      e.preventDefault();
      if (phase === 'pause') return;
      if (phase === 'wait') {
        msg.textContent = 'Sớm quá!';
        ctx.bad(lamp);
        add(-1);
        clearTimeout(timer);
        schedule();
        return;
      }
      if (color === GREEN) {
        const ms = Math.round(performance.now() - shownAt);
        msg.textContent = `${ms} ms`;
        ctx.good(lamp);
        add(1);
      } else {
        msg.textContent = color === RED ? 'Đèn đỏ mà!' : 'Không phải xanh lá!';
        ctx.bad(lamp);
        add(-1);
      }
      clearTimeout(timer);
      phase = 'pause';
      ctx.after(300, schedule);
    });
    schedule();
  },
};
