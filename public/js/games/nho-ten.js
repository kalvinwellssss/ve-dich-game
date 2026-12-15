// Nhớ tên emoji: học tên của từng nhân vật, sau đó trả lời ai tên gì.
import { h } from '../core/dom.js';
import { emo, ANIMALS, PEOPLE, NAMES, NAME_GROUPS } from '../core/emoji.js';

const P = [
  { k: 4, goal: 10, study: 12, pool: 'animals', opts: 4 },
  { k: 5, goal: 12, study: 14, pool: 'animals', opts: 4, similar: true },
  { k: 6, goal: 14, study: 16, pool: 'people', opts: 4, similar: true },
  { k: 7, goal: 16, study: 18, pool: 'people', opts: 5, similar: true, reverse: true },
  { k: 8, goal: 18, study: 20, pool: 'people', opts: 6, similar: true, reverse: true, extra: 2, ms: 6000 },
];

export default {
  id: 'nho-ten',
  name: 'Nhớ tên',
  icon: '📛',
  cat: 'tri-nho',
  limits: [180, 210, 240, 270, 300],
  rules: (lv) => {
    const p = P[lv - 1];
    return `Nhớ tên ${p.k} nhân vật rồi trả lời ai tên gì.` + (p.reverse ? ' Có lúc hỏi ngược: cho tên, chọn mặt.' : '') + (p.extra ? ` Giữa chừng có thêm ${p.extra} người mới.` : '');
  },
  goal: (lv) => `đúng ${P[lv - 1].goal} câu, sai lùi 1`,

  mount(ctx) {
    const p = P[ctx.level - 1];
    const rng = ctx.rng;
    let score = 0;
    let locked = true;
    let lastIdx = -1;
    let qTimer = null;
    ctx.setGoal(0, p.goal);

    // Chọn tên: ải khó lấy theo nhóm na ná
    const pickNames = (n, avoid = []) => {
      let pool;
      if (p.similar) {
        pool = [];
        for (const g of rng.shuffle(NAME_GROUPS.slice())) pool.push(...rng.shuffle(g.slice()));
      } else pool = rng.shuffle(NAMES.slice());
      return pool.filter((x) => !avoid.includes(x)).slice(0, n);
    };
    const faces = rng.shuffle((p.pool === 'animals' ? ANIMALS : PEOPLE).slice());
    const total = p.k + (p.extra || 0);
    const names = pickNames(total);
    const cast = faces.slice(0, total).map((ch, i) => ({ ch, name: names[i] }));
    let known = cast.slice(0, p.k);
    const allNameOpts = () => [...new Set([...names, ...pickNames(8, names)])];

    const wrap = h('div', { class: 'g-wrap' });
    ctx.stage.replaceChildren(wrap);
    // thẻ học tên nhỏ dần tới khi cả màn vừa khung (điện thoại thấp có 7–8 thẻ)
    const fitStudy = () => {
      if (!wrap.querySelector('.nt-study')) return;
      const room = ctx.size().h;
      for (const s of [58, 50, 44, 38, 32]) {
        wrap.style.setProperty('--nt-emo', `${s}px`);
        const kids = [...wrap.children];
        const need = kids.reduce((t, k) => t + k.offsetHeight, 0) + 12 * (kids.length - 1);
        if (need <= room) break;
      }
    };
    ctx.onResize(fitStudy);

    const study = (list, after) => {
      locked = true;
      const left = h('b', null, String(p.study));
      const cards = list.map((c) => h('div', { class: 'nt-card panel' }, emo(c.ch), h('span', null, c.name)));
      const go = h('button', { class: 'btn', type: 'button' }, 'Nhớ rồi');
      wrap.replaceChildren(h('p', { class: 'g-hint' }, 'Nhớ tên đi, còn ', left, ' giây'), h('div', { class: 'nt-study' }, cards), go);
      fitStudy();
      let t = p.study;
      const id = ctx.every(1000, () => {
        t--;
        left.textContent = String(Math.max(0, t));
        if (t <= 0) finish();
      });
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        clearInterval(id);
        after();
      };
      go.addEventListener('click', finish);
    };

    const add = (d) => {
      score = Math.max(0, score + d);
      ctx.setGoal(score, p.goal);
      if (score >= p.goal) ctx.win();
    };

    let extraDone = !p.extra;
    const ask = () => {
      clearTimeout(qTimer);
      if (!extraDone && score >= Math.floor(p.goal / 2)) {
        extraDone = true;
        const fresh = cast.slice(p.k);
        known = cast.slice();
        ctx.sound('stage');
        return study(fresh, ask);
      }
      let idx;
      do idx = rng.int(0, known.length - 1);
      while (known.length > 1 && idx === lastIdx);
      lastIdx = idx;
      const target = known[idx];
      const reverse = p.reverse && rng.chance(0.4);
      let opts;
      if (reverse) {
        const others = rng.sample(
          known.filter((c) => c !== target),
          Math.min(p.opts - 1, known.length - 1)
        );
        opts = rng.shuffle([target, ...others]);
      } else {
        const pool = allNameOpts().filter((n) => n !== target.name);
        // ưu tiên tên của người khác trong nhóm (dễ nhầm hơn)
        const knownNames = known.map((c) => c.name).filter((n) => n !== target.name);
        const pick = rng.sample(knownNames, Math.min(p.opts - 2, knownNames.length));
        const rest = rng.sample(
          pool.filter((n) => !pick.includes(n)),
          p.opts - 1 - pick.length
        );
        opts = rng.shuffle([target.name, ...pick, ...rest]);
      }
      const bar = h('i');
      const timebar = p.ms ? h('div', { class: 'timebar' }, bar) : null;
      const q = reverse
        ? h('div', { class: 'nt-q panel' }, h('span', { class: 'nt-ask' }, 'Ai là'), h('span', { class: 'nt-name' }, target.name))
        : h('div', { class: 'nt-q panel' }, emo(target.ch), h('span', { class: 'nt-ask' }, 'tên là gì?'));
      const btns = opts.map((o) => {
        const b = h('button', { class: `choice nt-opt${reverse ? ' face' : ''}`, type: 'button' }, reverse ? emo(o.ch) : o);
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          answer(reverse ? o === target : o === target.name, b, target);
        });
        return b;
      });
      wrap.replaceChildren(...[timebar, q, h('div', { class: 'nt-opts' }, btns)].filter(Boolean));
      locked = false;
      if (p.ms) {
        const t0 = performance.now();
        const stop = ctx.loop(() => {
          if (locked) return false;
          const k = 1 - (performance.now() - t0) / p.ms;
          bar.style.transform = `scaleX(${Math.max(0, k)})`;
          timebar.classList.toggle('low', k < 0.3);
          if (k <= 0) {
            answer(false, q, target);
            return false;
          }
        });
        ctx.onCleanup(stop);
      }
    };

    const answer = (ok, el, target) => {
      if (locked) return;
      locked = true;
      if (ok) {
        ctx.good(el);
        add(1);
        if (ctx.alive && score < p.goal) ctx.after(250, ask);
      } else {
        ctx.bad(el);
        add(-1);
        wrap.append(h('div', { class: 'nt-reveal panel' }, emo(target.ch), h('span', null, `là ${target.name}`)));
        ctx.after(1300, ask);
      }
    };

    study(known, ask);
  },
};
