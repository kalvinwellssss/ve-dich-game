// Ăn mừng: ruy băng giấy màu bắn từ 2 góc dưới (qua ải) và pháo hoa (về đích).
// Vẽ trên 1 canvas phủ toàn màn hình, không chặn chạm, tự gỡ khi xong.
const COLORS = ['#ffd447', '#ff6b6b', '#4fd69c', '#5ab0ff', '#a98bff', '#ff8fc7', '#ff9f43'];
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

let layer = null; // { cv, g, parts, sparks, rockets, raf, until }

function ensureLayer() {
  if (layer) return layer;
  const cv = document.createElement('canvas');
  cv.className = 'fx-layer';
  cv.setAttribute('aria-hidden', 'true');
  document.body.append(cv);
  const g = cv.getContext('2d');
  layer = { cv, g, parts: [], sparks: [], rockets: [], stars: [], raf: 0, last: performance.now(), W: 0, H: 0 };
  const fit = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    layer.W = window.innerWidth;
    layer.H = window.innerHeight;
    cv.width = Math.round(layer.W * dpr);
    cv.height = Math.round(layer.H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  fit();
  layer.fit = fit;
  window.addEventListener('resize', fit);
  layer.raf = requestAnimationFrame(tick);
  return layer;
}

function stop() {
  if (!layer) return;
  cancelAnimationFrame(layer.raf);
  window.removeEventListener('resize', layer.fit);
  layer.cv.remove();
  layer = null;
}

function tick(now) {
  const L = layer;
  if (!L) return;
  const dt = Math.min(0.033, (now - L.last) / 1000);
  L.last = now;
  const { g, W, H } = L;
  g.clearRect(0, 0, W, H);

  // ---- tên lửa pháo hoa bay lên rồi nổ
  for (const r of L.rockets) {
    if (now < r.start) continue;
    const k = Math.min(1, (now - r.start) / r.dur);
    const e = 1 - (1 - k) ** 2;
    const x = r.x0 + (r.x1 - r.x0) * e;
    const y = r.y0 + (r.y1 - r.y0) * e;
    g.strokeStyle = 'rgba(255, 214, 120, 0.9)';
    g.lineWidth = 3;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - (r.x1 - r.x0) * 0.04, y + 26);
    g.stroke();
    if (k >= 1 && !r.done) {
      r.done = true;
      burst(L, r.x1, r.y1, r.colors);
    }
  }
  L.rockets = L.rockets.filter((r) => !r.done);

  // ---- tia lửa
  for (const s of L.sparks) {
    s.life -= dt;
    s.vx *= 1 - 1.4 * dt;
    s.vy = s.vy * (1 - 1.4 * dt) + 260 * dt;
    const px = s.x, py = s.y;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const a = Math.max(0, s.life / s.max);
    g.globalAlpha = a;
    g.strokeStyle = s.color;
    g.lineWidth = s.w;
    g.beginPath();
    g.moveTo(px - s.vx * 0.03, py - s.vy * 0.03);
    g.lineTo(s.x, s.y);
    g.stroke();
    if (s.twinkle && Math.random() < 0.3) {
      g.fillStyle = '#fff';
      g.fillRect(s.x - 1, s.y - 1, 2, 2);
    }
  }
  g.globalAlpha = 1;
  L.sparks = L.sparks.filter((s) => s.life > 0);

  // ---- sao nhỏ khi trả lời đúng
  for (const st of L.stars) {
    st.life -= dt;
    st.vx *= 1 - 4 * dt;
    st.vy = st.vy * (1 - 4 * dt) + 220 * dt;
    st.x += st.vx * dt;
    st.y += st.vy * dt;
    st.rot += st.spin * dt;
    const k = Math.max(0, st.life / st.max);
    g.globalAlpha = Math.min(1, k * 1.6);
    g.fillStyle = st.color;
    g.strokeStyle = 'rgba(29, 26, 47, 0.55)';
    g.lineWidth = 1.2;
    g.save();
    g.translate(st.x, st.y);
    g.rotate(st.rot);
    const r = st.r * (0.55 + 0.45 * k);
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 ? r * 0.45 : r;
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }
  g.globalAlpha = 1;
  L.stars = L.stars.filter((st) => st.life > 0);

  // ---- ruy băng giấy
  for (const p of L.parts) {
    if (now < p.start) continue;
    p.vx *= 1 - p.drag * dt;
    p.vy = p.vy * (1 - p.drag * dt) + p.grav * dt;
    p.x += p.vx * dt + Math.sin(p.phase) * p.sway * dt;
    p.y += p.vy * dt;
    p.phase += p.spin * dt;
    p.rot += p.rspin * dt;
    p.life -= dt;
    const fade = Math.min(1, p.life / 0.5);
    g.globalAlpha = Math.max(0, fade);
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.rot);
    if (p.kind === 'streamer') {
      g.strokeStyle = p.color;
      g.lineWidth = 4;
      g.lineCap = 'round';
      g.beginPath();
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const xx = (t - 0.5) * p.len;
        const yy = Math.sin(t * 9 + p.phase * 2) * 6;
        if (i === 0) g.moveTo(xx, yy);
        else g.lineTo(xx, yy);
      }
      g.stroke();
    } else {
      g.scale(1, Math.cos(p.phase));
      g.fillStyle = p.color;
      if (p.kind === 'dot') {
        g.beginPath();
        g.arc(0, 0, p.w / 2, 0, Math.PI * 2);
        g.fill();
      } else g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    }
    g.restore();
  }
  g.globalAlpha = 1;
  L.parts = L.parts.filter((p) => p.life > 0 && p.y < H + 80);

  // hết hiệu ứng thì giữ lớp vẽ thêm 2 giây (bấm đúng liên tục không phải tạo lại canvas), rồi gỡ
  if (!L.parts.length && !L.sparks.length && !L.rockets.length && !L.stars.length) {
    L.idle ||= now;
    if (now - L.idle > 2000) return stop();
  } else L.idle = 0;
  L.raf = requestAnimationFrame(tick);
}

function burst(L, x, y, colors) {
  const n = reduce() ? 18 : 54;
  const speed = Math.min(L.W, L.H) * 0.55;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + rand(-0.08, 0.08);
    const v = speed * rand(0.55, 1);
    const life = rand(0.9, 1.4);
    L.sparks.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, life, max: life, color: pick(colors), w: rand(2, 3.4), twinkle: Math.random() < 0.4 });
  }
}

// Ruy băng + giấy màu bắn từ 2 góc dưới lên rồi rơi lả tả (~2,5 giây)
export function confetti({ count = 150 } = {}) {
  const L = ensureLayer();
  const n = reduce() ? 30 : count;
  const s = Math.max(0.7, Math.min(1.4, L.H / 800));
  const now = performance.now();
  for (let i = 0; i < n; i++) {
    const left = i % 2 === 0;
    const kind = i % 7 === 0 ? 'streamer' : i % 3 === 0 ? 'dot' : 'paper';
    const life = rand(2.1, 3.2);
    L.parts.push({
      kind,
      start: now + rand(0, 160),
      x: left ? rand(-10, 20) : L.W - rand(-10, 20),
      y: L.H + rand(0, 20),
      vx: (left ? 1 : -1) * rand(220, 720) * s,
      vy: -rand(950, 1550) * s,
      grav: 1250 * s,
      drag: kind === 'streamer' ? 1.9 : 1.5,
      sway: rand(20, 60),
      phase: rand(0, 6),
      spin: rand(6, 14),
      rot: rand(0, 6),
      rspin: rand(-6, 6),
      w: kind === 'dot' ? rand(6, 9) : rand(7, 11),
      h: rand(12, 20),
      len: rand(50, 80),
      color: pick(COLORS),
      life,
    });
  }
}

// Pháo hoa nổ nhiều đợt (~3,5 giây), kèm giấy màu
export function fireworks({ bursts = 8 } = {}) {
  const L = ensureLayer();
  const now = performance.now();
  const k = reduce() ? 3 : bursts;
  for (let i = 0; i < k; i++) {
    const x1 = L.W * rand(0.15, 0.85);
    const c1 = pick(COLORS);
    let c2 = pick(COLORS);
    if (c2 === c1) c2 = '#ffffff';
    L.rockets.push({
      start: now + 150 + i * 380 + rand(-60, 60),
      dur: rand(520, 700),
      x0: x1 + rand(-60, 60),
      y0: L.H + 10,
      x1,
      y1: L.H * rand(0.14, 0.42),
      colors: [c1, c2, '#fff6c7'],
    });
  }
  confetti({ count: 110 });
}

// Chùm sao nhỏ bung ra từ chỗ vừa bấm đúng (~0,5 giây, nhẹ, không che bàn chơi)
const STAR_COLORS = ['#ffd447', '#ffd447', '#ff8fb1', '#4fd69c', '#5db7ff'];
export function stars(x, y, n = 7) {
  if (reduce()) return;
  const L = ensureLayer();
  if (L.stars.length > 60) return;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand(-0.3, 0.3);
    const v = rand(150, 270);
    const life = rand(0.42, 0.6);
    L.stars.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life, max: life, r: rand(5, 8.5), rot: rand(0, 6), spin: rand(-8, 8), color: STAR_COLORS[i % STAR_COLORS.length] });
  }
  if (!L.raf) L.raf = requestAnimationFrame(tick);
}
