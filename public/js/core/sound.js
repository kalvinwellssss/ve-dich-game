// Âm thanh tổng hợp bằng Web Audio (không cần file âm thanh).
// Mỗi nhóm trò một nhạc cụ: Phản xạ = marimba gỗ, Trí nhớ = hộp nhạc, Logic = piano, Quan sát = chuông nhỏ.
// Mọi nốt nằm trong thang 5 âm (Đô Rê Mi Son La) nên chồng lên nhau vẫn êm; trả lời đúng liên tiếp
// thì đi dần theo một giai điệu, như người chơi đang tự đánh một bản nhạc nhỏ.
const KEY = 've-dich-muted';
let ctx = null;
let muted = localStorage.getItem(KEY) === '1';

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// Gọi trong lần chạm đầu tiên để iOS cho phép phát âm thanh.
export function unlockAudio() {
  const a = audio();
  if (!a) return;
  const b = a.createBuffer(1, 1, 22050);
  const s = a.createBufferSource();
  s.buffer = b;
  s.connect(a.destination);
  s.start(0);
}

export const isMuted = () => muted;
export function setMuted(v) {
  muted = v;
  localStorage.setItem(KEY, v ? '1' : '0');
}

// ---------------------------------------------------------------- đường tiếng chung
// Nén nhẹ để không bao giờ chói/rè + vang phòng (reverb) ngắn cho tiếng tròn, "sang"
let master = null;
let reverbIn = null;
function bus(a) {
  if (master) return master;
  const comp = a.createDynamicsCompressor();
  comp.threshold.value = -20;
  comp.knee.value = 14;
  comp.ratio.value = 3;
  comp.attack.value = 0.003;
  comp.release.value = 0.25;
  const out = a.createGain();
  out.gain.value = 0.95;
  comp.connect(out).connect(a.destination);
  master = a.createGain();
  master.connect(comp);

  const len = Math.floor(a.sampleRate * 1.6);
  const ir = a.createBuffer(2, len, a.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  }
  const conv = a.createConvolver();
  conv.buffer = ir;
  const wet = a.createGain();
  wet.gain.value = 0.2;
  reverbIn = a.createGain();
  reverbIn.connect(conv).connect(wet).connect(comp);
  return master;
}

// Đầu ra của 1 nốt: lọc trầm dần (tiếng sáng lúc gõ rồi dịu lại) + gửi một phần sang vang
function voiceOut(a, t0, send, bright, mellow) {
  const m = bus(a);
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 0.3;
  lp.frequency.setValueAtTime(Math.min(16000, bright), t0);
  lp.frequency.exponentialRampToValueAtTime(Math.min(16000, mellow), t0 + 0.35);
  const s = a.createGain();
  s.gain.value = send;
  lp.connect(m);
  lp.connect(s).connect(reverbIn);
  return lp;
}

function partial(a, out, freq, t0, peak, attack, decay, type = 'sine') {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
  o.connect(g).connect(out);
  o.start(t0);
  o.stop(t0 + attack + decay + 0.05);
}

// Tiếng gió/nước "vút" mềm: nhiễu qua bộ lọc dải hẹp quét tần số
function whoosh(start, dur, vol = 0.03, from = 500, to = 2200) {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + start;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const s = a.createBufferSource();
  s.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 0.9;
  f.frequency.setValueAtTime(from, t0);
  f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.4);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f).connect(g).connect(bus(a));
  s.start(t0);
  s.stop(t0 + dur + 0.02);
}

// Tiếng "bụp" giấy màu / pháo hoa nhỏ: nhiễu rất ngắn, lọc trầm
function puff(start, vol = 0.08, freq = 1800) {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + start;
  const len = Math.floor(a.sampleRate * 0.12);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 4;
  const s = a.createBufferSource();
  s.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq;
  const g = a.createGain();
  g.gain.value = vol;
  const r = a.createGain();
  r.gain.value = 0.5;
  s.connect(f).connect(g).connect(bus(a));
  g.connect(r).connect(reverbIn);
  s.start(t0);
}

// ---------------------------------------------------------------- nhạc cụ
const VOICE = {
  // Piano mềm: âm gốc + bè lệch nhẹ cho ấm + vài hoạ âm tắt nhanh hơn, nốt trầm ngân lâu hơn
  piano(a, f, t0, v) {
    const d = Math.max(0.7, Math.min(2.2, 2.4 - (f - 200) / 900));
    const out = voiceOut(a, t0, 0.55, f * 9, f * 3);
    partial(a, out, f, t0, v, 0.004, d);
    partial(a, out, f * 1.0012, t0, v * 0.45, 0.004, d * 0.95);
    partial(a, out, f * 2.0016, t0, v * 0.3, 0.004, d * 0.55);
    partial(a, out, f * 3.004, t0, v * 0.11, 0.003, d * 0.35);
    partial(a, out, f * 4.01, t0, v * 0.05, 0.003, d * 0.25);
  },
  // Marimba gỗ: tròn, nảy, tắt nhanh; hoạ âm bậc 4 đặc trưng của phím gỗ
  marimba(a, f, t0, v) {
    const out = voiceOut(a, t0, 0.25, 7000, 3200);
    partial(a, out, f, t0, v * 1.15, 0.002, 0.55);
    partial(a, out, f * 4, t0, v * 0.3, 0.001, 0.09);
    partial(a, out, f * 9.9, t0, v * 0.05, 0.001, 0.03);
  },
  // Hộp nhạc: trong, lung linh, ngân dài
  box(a, f, t0, v) {
    const out = voiceOut(a, t0, 0.8, 9000, 6000);
    partial(a, out, f, t0, v * 0.95, 0.004, 1.3);
    partial(a, out, f * 1.004, t0, v * 0.33, 0.004, 1.15);
    partial(a, out, f * 2, t0, v * 0.19, 0.003, 0.5);
    partial(a, out, f * 4.2, t0, v * 0.06, 0.002, 0.12);
  },
  // Chuông nhỏ (glockenspiel): hoạ âm lệch kiểu chuông kim loại
  bell(a, f, t0, v) {
    const out = voiceOut(a, t0, 0.6, 10000, 7000);
    partial(a, out, f, t0, v * 0.75, 0.002, 1.1);
    partial(a, out, f * 2.756, t0, v * 0.24, 0.002, 0.55);
    partial(a, out, f * 5.404, t0, v * 0.1, 0.001, 0.25);
    partial(a, out, f * 8.933, t0, v * 0.04, 0.001, 0.1);
  },
};
const INST_OF = { 'phan-xa': 'marimba', 'tri-nho': 'box', logic: 'piano', 'quan-sat': 'bell' };
const SHIFT = { marimba: -12, piano: 0, box: 0, bell: 0 }; // marimba nghe hay ở quãng trầm hơn
let inst = 'piano';

// Đổi nhạc cụ theo nhóm trò (null = piano cho các màn ngoài trò chơi)
export function setInstrument(cat) {
  inst = INST_OF[cat] || 'piano';
}

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
function note(midi, vol = 0.08, at = 0, voice = inst) {
  const a = audio();
  if (!a) return;
  VOICE[voice](a, mtof(midi + (voice === inst ? SHIFT[voice] : 0)), a.currentTime + at + 0.005, vol);
}
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ---------------------------------------------------------------- giai điệu khi trả lời đúng
// Mi Son La Đô La Son Mi Son Rê Mi Son La Son Mi Rê Đô (thang 5 âm, lặp lại)
const MELODY = [76, 79, 81, 84, 81, 79, 76, 79, 74, 76, 79, 81, 79, 76, 74, 72];
const BASS = { 0: 48, 4: 45, 8: 43, 12: 48 }; // Đô – La – Son – Đô đỡ mỗi 4 nốt
const QUICK_MS = 1300;
let melodyStep = 0;
let lastHitAt = -Infinity;

function melodyNote(withBass) {
  const now = performance.now();
  const quick = now - lastHitAt < QUICK_MS;
  lastHitAt = now;
  const i = melodyStep % MELODY.length;
  melodyStep++;
  note(MELODY[i], 0.085);
  if (withBass && BASS[i] != null && inst !== 'marimba') note(BASS[i], 0.05);
  // đúng nhanh liên tiếp: thêm tiếng lấp lánh cao hơn 1 quãng tám
  if (quick) note(MELODY[i] + 12, 0.028, 0.06, 'bell');
}

// Mỗi ải mới, giai điệu bắt đầu lại từ nốt đầu
export function resetMelody() {
  melodyStep = 0;
  lastHitAt = -Infinity;
}

const SOUNDS = {
  // chạm, chọn, bỏ chọn: nốt rất nhẹ
  tap: () => note(pick([79, 81, 84]), 0.045),
  select: () => note(81, 0.06),
  deselect: () => note(76, 0.04),
  rotate: () => note(pick([84, 86]), 0.035),
  // đúng: đi tiếp giai điệu
  good: () => melodyNote(false),
  match: () => melodyNote(true),
  snap: () => {
    melodyNote(false);
    puff(0, 0.03, 900);
  },
  pop: () => {
    note(88, 0.06);
    note(93, 0.03, 0.05, 'bell');
  },
  // sai / hết giờ: 1 nốt trầm ngắn hơi chênh, nghe là biết sai nhưng không chói
  bad: () => {
    const a = audio();
    if (!a) return;
    const t0 = a.currentTime + 0.005;
    const out = voiceOut(a, t0, 0.15, 1500, 650);
    partial(a, out, 196, t0, 0.12, 0.006, 0.3, 'triangle');
    partial(a, out, 207.65, t0, 0.09, 0.006, 0.28, 'triangle');
    melodyStep = 0;
  },
  wrong: () => SOUNDS.bad(),
  drop: () => {
    note(60, 0.035);
    whoosh(0, 0.16, 0.012, 1400, 500);
  },
  flip: () => {
    note(79, 0.05);
    note(84, 0.06, 0.08);
  },
  swap: () => {
    whoosh(0, 0.18, 0.018, 900, 2600);
    note(81, 0.035, 0.03);
  },
  pour: () => {
    whoosh(0, 0.38, 0.022, 350, 1200);
    [88, 91, 93].forEach((m, i) => note(m + pick([0, 2, -3]), 0.02, 0.06 + i * 0.07, 'bell'));
  },
  shuffle: () => {
    whoosh(0, 0.42, 0.02);
    [72, 76, 79, 84].forEach((m, i) => note(m, 0.045, 0.05 + i * 0.07));
  },
  hint: () => {
    note(88, 0.05);
    note(91, 0.05, 0.08);
  },
  // đồng hồ còn dưới 10 giây: tiếng gõ gỗ nhỏ
  tick: () => note(96, 0.03, 0, 'marimba'),
  // 3-2-1 và xuất phát
  count: () => note(67, 0.09, 0, 'piano'),
  go: () => [72, 76, 79, 84].forEach((m, i) => note(m, 0.075, i * 0.045, 'piano')),
  // giới thiệu ải
  stage: () => [72, 76, 79].forEach((m, i) => note(m, 0.06, i * 0.09, 'piano')),
  // xong 1 bàn nhỏ: chạy nốt đi lên bằng nhạc cụ của trò
  roundClear: () => {
    [76, 79, 81, 84, 88].forEach((m, i) => note(m, 0.065, i * 0.07));
    note(96, 0.03, 0.36, 'bell');
  },
  // qua ải: tiếng giấy màu bung + hợp âm đi lên
  levelClear: () => {
    puff(0, 0.09, 2200);
    puff(0.05, 0.07, 1600);
    [72, 76, 79, 84].forEach((m, i) => note(m, 0.08, 0.05 + i * 0.08, 'piano'));
    [84, 88, 91].forEach((m) => note(m, 0.05, 0.42, 'piano'));
    [96, 100, 103].forEach((m, i) => note(m, 0.025, 0.45 + i * 0.06, 'bell'));
  },
  // về đích: giai điệu chiến thắng + pháo hoa nổ lốp bốp
  victory: () => {
    const tune = [72, 76, 79, 84, 79, 84, 88];
    tune.forEach((m, i) => note(m, 0.08, i * 0.12, 'piano'));
    [48, 55, 60].forEach((m) => note(m, 0.05, 0, 'piano'));
    [84, 88, 91, 96].forEach((m) => note(m, 0.05, 0.86, 'piano'));
    [53, 60].forEach((m) => note(m, 0.045, 0.86, 'piano'));
    for (let k = 0; k < 6; k++) {
      puff(0.3 + k * 0.28, 0.07, 1400 + k * 150);
      note(pick([96, 98, 100, 103, 105]), 0.022, 0.34 + k * 0.28, 'bell');
    }
  },
  // hết giờ / bỏ cuộc: đi xuống nhẹ nhàng, không gắt
  gameOver: () => [69, 65, 62, 57].forEach((m, i) => note(m, 0.06, i * 0.17, 'piano')),
  roundFail: () => SOUNDS.bad(),
  bomb: () => {
    puff(0, 0.12, 700);
    note(48, 0.08, 0, 'piano');
  },
  power: () => [72, 76, 79, 84].forEach((m, i) => note(m, 0.06, i * 0.06)),
};

export function play(name) {
  if (muted) return;
  try {
    SOUNDS[name]?.();
  } catch {
    /* thiết bị không hỗ trợ âm thanh */
  }
}

// Rung nhẹ (chỉ Android hỗ trợ; iOS bỏ qua).
export function buzz(ms = 12) {
  if (muted || !navigator.vibrate) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  navigator.vibrate(ms);
}
