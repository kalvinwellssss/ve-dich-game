// Về Đích: khung chính (trang chủ, phòng riêng, 5 ải, kết quả, bảng xếp hạng).
import { h, fmt, fmtFine, sleep } from './core/dom.js';
import { Rng, hashSeed, randomSeed } from './core/rng.js';
import * as sound from './core/sound.js';
import * as api from './core/api.js';
import { emo, AVATARS } from './core/emoji.js';
import { createCtx } from './core/game-ctx.js';
import { confetti, fireworks } from './core/celebrate.js';
import { startHomeBg, stopHomeBg } from './core/home-bg.js';
import { installNoZoom, snapZoomBack } from './core/no-zoom.js';
import { GAMES, CATS, gameById } from './games/registry.js';

const REDUCED = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const LEVELS = [
  { label: 'Dễ', color: 'var(--lv1)' },
  { label: 'Vừa', color: 'var(--lv2)' },
  { label: 'Khó', color: 'var(--lv3)' },
  { label: 'Rất khó', color: 'var(--lv4)' },
  { label: 'Siêu khó', color: 'var(--lv5)' },
];
const TOTAL_LEVELS = 5;
const ROOM_POLL_MS = 2000;
const BOARD_POLL_MS = 5000;
const ROOM_MAX = 10;

const ICON = {
  flag: '<svg viewBox="0 0 24 24"><path d="M5 21V4m0 0h11l-2 4 2 4H5"/></svg>',
  on: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  off: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l5 6m0-6l-5 6"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
  crown: '<svg viewBox="0 0 24 24"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/></svg>',
  door: '<svg viewBox="0 0 24 24"><path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10"/></svg>',
};

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const host = location.hostname;
const isLocal =
  host === 'localhost' || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) || host.endsWith('.local');

// Tên + avatar: nhớ trong máy cho lần sau, nhưng mỗi tab giữ bản riêng
// (mở 2 tab đặt 2 tên khác nhau thì tab nào ghi đúng tên tab đó).
const me = (() => {
  const store = (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* chế độ riêng tư: bỏ qua */
    }
  };
  const read = (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  };
  let name = sessionStorage.getItem('ve-dich-tab-name') ?? (read('ve-dich-name') || '');
  let avatar = sessionStorage.getItem('ve-dich-tab-avatar') ?? read('ve-dich-avatar');
  if (!AVATARS.includes(avatar)) avatar = AVATARS[Math.floor(Math.random() * AVATARS.length)];
  return {
    get name() {
      return name;
    },
    set name(v) {
      name = v;
      sessionStorage.setItem('ve-dich-tab-name', v);
      store('ve-dich-name', v);
    },
    get avatar() {
      return avatar;
    },
    set avatar(v) {
      avatar = v;
      sessionStorage.setItem('ve-dich-tab-avatar', v);
      store('ve-dich-avatar', v);
    },
  };
})();

let run = null; // lượt chơi đang diễn ra
let room = null; // phòng riêng đang ở
let boardTimer = null;
let clockTimer = null;
let currentCtx = null;
const roomViews = new Map(); // hàm vẽ → phần tử: các phần giao diện cần vẽ lại khi phòng có dữ liệu mới
let pendingBoard = null; // bảng vàng vừa dựng, chờ gắn vào màn hình rồi mới bắt đầu tự cập nhật
let boardTick = null;

// ============================================================ tiện ích giao diện
function cleanName(v) {
  return String(v ?? '')
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 20);
}

function screen(name, ...kids) {
  stopBoard();
  hideCount();
  if (name !== 'play') sound.setInstrument(null);
  if (name !== 'home') stopHomeBg();
  const el = h('div', { class: `screen screen-${name}` }, ...kids);
  app.replaceChildren(el);
  // bỏ các phần của màn cũ, giữ phần vừa dựng cho màn mới
  for (const [f, node] of roomViews) if (!node.isConnected) roomViews.delete(f);
  if (pendingBoard?.node.isConnected) startBoard(pendingBoard.draw);
  pendingBoard = null;
  document.body.dataset.screen = name;
  window.scrollTo(0, 0);
  if (name === 'play') snapZoomBack(); // lỡ đang phóng to thì thu về trước khi vào chơi
  return el;
}

function icon(name) {
  return h('span', { class: 'ico', html: ICON[name] });
}

function muteBtn() {
  const b = h('button', { class: 'icon-btn', type: 'button' });
  const upd = () => {
    b.replaceChildren(icon(sound.isMuted() ? 'off' : 'on'));
    b.setAttribute('aria-label', sound.isMuted() ? 'Bật âm thanh' : 'Tắt âm thanh');
  };
  b.onclick = () => {
    sound.setMuted(!sound.isMuted());
    if (!sound.isMuted()) sound.play('tap');
    upd();
  };
  upd();
  return b;
}

function logo() {
  return h(
    'button',
    { class: 'logo', type: 'button', 'aria-label': 'Về trang chủ', onclick: () => goHome() },
    h('span', { class: 'logo-flag' }, emo('🏁')),
    h('span', { class: 'logo-text' }, 'Về Đích')
  );
}

function topBar(...extra) {
  return h('header', { class: 'topbar' }, logo(), h('div', { class: 'topbar-r' }, ...extra, muteBtn()));
}

function toast(text, ms = 2600) {
  document.querySelector('.toast')?.remove();
  const t = h('div', { class: 'toast', role: 'status' }, text);
  document.body.append(t);
  setTimeout(() => t.remove(), ms);
}

function confirmBox(text, okText = 'Đồng ý', cancelText = 'Thôi') {
  return new Promise((resolve) => {
    const close = (v) => {
      m.remove();
      resolve(v);
    };
    const m = h(
      'div',
      { class: 'modal' },
      h(
        'div',
        { class: 'card modal-card' },
        h('p', null, text),
        h(
          'div',
          { class: 'row' },
          h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => close(false) }, cancelText),
          h('button', { class: 'btn btn-danger', type: 'button', onclick: () => close(true) }, okText)
        )
      )
    );
    document.body.append(m);
  });
}

// Đếm ngược 3-2-1: 1 lớp phủ mờ che thẻ giới thiệu để số không đè lên chữ
function showCount(n) {
  let layer = document.querySelector('.count-layer');
  if (!layer) {
    layer = h('div', { class: 'count-layer' });
    document.body.append(layer);
  }
  layer.replaceChildren(h('span', { class: 'count-num' }, n));
}
function hideCount() {
  document.querySelector('.count-layer')?.remove();
}

function bigOverlay(text, cls = '', ms = 900) {
  // Qua ải / về đích: chữ nằm trên dải ruy băng
  const inner =
    cls === 'win'
      ? h('div', { class: 'ribbon' }, h('i', { class: 'tail l' }), h('i', { class: 'tail r' }), h('span', null, text))
      : h('span', null, text);
  const o = h('div', { class: `big-overlay ${cls}` }, inner);
  document.body.append(o);
  setTimeout(() => o.remove(), ms);
  return o;
}

// 5 chấm tiến độ: ải đã qua (có giờ), ải hiện tại, ải sắp tới
function levelDots(current = run?.level ?? 0, failedAt = -1) {
  return h(
    'ol',
    { class: 'dots' },
    LEVELS.map((L, i) => {
      const done = run && i < run.times.length + (run.startLevel || 0) && i >= (run.startLevel || 0);
      const t = done ? run.times[i - (run.startLevel || 0)] : null;
      const state = i === failedAt ? 'fail' : done ? 'done' : i === current ? 'now' : 'next';
      return h(
        'li',
        { class: `dot dot-${state}`, style: { '--c': L.color } },
        h('b', null, i + 1),
        h('small', null, state === 'done' ? fmt(t) : state === 'fail' ? 'Dừng' : L.label)
      );
    })
  );
}

// ============================================================ bảng xếp hạng
// Danh sách tự cập nhật (bảng vàng, người trong phòng): chỉ dòng mới chạy hiệu ứng hiện ra,
// dòng đã có thì đứng yên, để bảng không nháy lại mỗi lần tải.
function settle(list, rows, keys) {
  const prev = list._keys;
  rows.forEach((r, i) => {
    if (prev?.has(keys[i])) r.classList.add('still');
  });
  list._keys = new Set(keys);
  list.replaceChildren(...rows);
}

function lbRow(e, i) {
  const mine = me.name && api.nameKey(e.name) === api.nameKey(me.name);
  return h(
    'li',
    { class: `lb-row${mine ? ' mine' : ''} rank-${i + 1}`, style: { '--i': i } },
    h('span', { class: 'lb-rank' }, i + 1),
    h('span', { class: 'lb-ava' }, emo(e.avatar || '🙂')),
    h('span', { class: 'lb-name' }, e.name),
    h('span', { class: `lb-lv${e.levels >= TOTAL_LEVELS ? ' fin' : ''}` }, e.levels >= TOTAL_LEVELS ? 'Về đích' : `${e.levels}/5 ải`),
    h('span', { class: 'lb-time' }, fmtFine(e.total_ms))
  );
}

function boardCard(title = 'Top 5 bảng vàng') {
  const list = h('ol', { class: 'lb' });
  const status = h('p', { class: 'lb-status' }, 'Đang tải…');
  const draw = (entries) => {
    if (entries.length) settle(list, entries.map(lbRow), entries.map((e) => api.nameKey(e.name)));
    else settle(list, [h('li', { class: 'lb-empty' }, 'Chưa có ai lên bảng. Bạn mở hàng nhé.')], ['']);
    const online = api.getMode() === 'online';
    status.textContent = online ? 'Tự cập nhật liên tục' : 'Chỉ lưu trên máy này';
    status.classList.toggle('online', online);
  };
  pendingBoard = { draw, node: list };
  return h(
    'section',
    { class: 'card lb-card' },
    h('h2', null, title),
    h('p', { class: 'lb-sub' }, 'Ai qua nhiều ải hơn đứng trên. Bằng ải thì ai nhanh hơn đứng trên. Mỗi tên giữ 1 dòng.'),
    list,
    status
  );
}

function startBoard(draw) {
  stopBoard();
  let first = true;
  const tick = async () => {
    if (!first && document.visibilityState === 'hidden') return;
    first = false;
    try {
      draw(await api.fetchTop());
    } catch {
      /* mất mạng tạm thời: giữ bảng cũ */
    }
  };
  tick();
  boardTick = tick;
  boardTimer = setInterval(tick, BOARD_POLL_MS);
}

function stopBoard() {
  clearInterval(boardTimer);
  boardTimer = null;
  boardTick = null;
}

// ============================================================ trang chủ
function goHome() {
  if (run && !run.done && run.mode !== 'test') {
    confirmBox('Đang chơi dở. Thoát ra trang chủ là mất lượt này.', 'Thoát').then((ok) => {
      if (ok) {
        abortPlay();
        leaveRoom();
        renderHome();
      }
    });
    return;
  }
  abortPlay();
  if (room) leaveRoom();
  renderHome();
}

function renderHome() {
  run = null;
  const invite = (params.get('phong') || '').toUpperCase().slice(0, 4);
  const nameIn = h('input', {
    class: 'input',
    maxlength: 20,
    placeholder: 'Tên của bạn',
    value: me.name,
    autocomplete: 'nickname',
    enterkeyhint: 'done',
    'aria-label': 'Tên của bạn',
  });
  const err = h('p', { class: 'form-err', role: 'alert' });
  nameIn.oninput = () => (err.textContent = '');

  const avaBtn = h('button', { class: 'ava-btn', type: 'button', 'aria-label': 'Đổi emoji đại diện' }, emo(me.avatar));
  const avaGrid = h('div', { class: 'ava-grid', hidden: true });
  const drawAvas = () =>
    avaGrid.replaceChildren(
      ...AVATARS.map((a) =>
        h(
          'button',
          {
            class: `ava-opt${a === me.avatar ? ' on' : ''}`,
            type: 'button',
            'aria-label': `Chọn ${a}`,
            onclick: () => {
              me.avatar = a;
              avaBtn.replaceChildren(emo(a));
              avaGrid.hidden = true;
              sound.play('pop');
            },
          },
          emo(a)
        )
      )
    );
  avaBtn.onclick = () => {
    drawAvas();
    avaGrid.hidden = !avaGrid.hidden;
  };

  const needName = () => {
    sound.unlockAudio();
    const n = cleanName(nameIn.value);
    if (!n) {
      err.textContent = 'Nhập tên trước đã nhé';
      nameIn.focus();
      return null;
    }
    me.name = n;
    nameIn.value = n;
    return n;
  };

  const codeIn = h('input', {
    class: 'input code-in',
    maxlength: 4,
    placeholder: 'MÃ',
    value: invite,
    autocapitalize: 'characters',
    autocomplete: 'off',
    'aria-label': 'Mã phòng 4 ký tự',
  });
  codeIn.oninput = () => (codeIn.value = codeIn.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));

  const soloBtn = h('button', { class: 'btn btn-big', type: 'button', onclick: () => needName() && startSolo() }, '🏁 Chơi một mình');
  const createBtn = h('button', { class: 'btn btn-sky', type: 'button', onclick: () => needName() && doCreateRoom(createBtn) }, 'Tạo phòng');
  const joinBtn = h('button', { class: 'btn btn-mint', type: 'button', onclick: () => needName() && doJoinRoom(codeIn.value, joinBtn) }, 'Vào phòng');

  const playerCard = h(
    'section',
    { class: 'card player-card' },
    h('h2', null, 'Bạn là ai?'),
    h('div', { class: 'who' }, avaBtn, nameIn),
    avaGrid,
    err,
    invite
      ? h(
          'div',
          { class: 'invite' },
          h('p', null, 'Bạn được mời vào phòng ', h('b', null, invite)),
          h('button', { class: 'btn btn-big btn-mint', type: 'button', onclick: () => needName() && doJoinRoom(invite, joinBtn) }, `Vào phòng ${invite}`)
        )
      : null,
    h('div', { class: 'actions' }, soloBtn),
    h(
      'div',
      { class: 'room-box' },
      h('p', { class: 'room-hint' }, `Rủ bạn bè: tạo phòng rồi gửi mã, tối đa ${ROOM_MAX} người cùng xuất phát.`),
      h('div', { class: 'room-row' }, createBtn, h('span', { class: 'or' }, 'hoặc'), codeIn, joinBtn)
    )
  );

  screen(
    'home',
    topBar(),
    h(
      'div',
      { class: 'home-hero' },
      h('h1', { class: 'hero-title' }, 'Ai ', h('span', { class: 'mark' }, 'về đích'), ' trước?')
    ),
    h('div', { class: 'home-grid' }, playerCard, boardCard())
  );
  startHomeBg(GAMES.map((g) => g.icon));
  if (!me.name) nameIn.focus({ preventScroll: true });
}

// ============================================================ trang thử từng trò (chỉ chạy trên máy)
function renderTestHub() {
  run = null;
  const cards = Object.entries(CATS).map(([key, c]) =>
    h(
      'section',
      { class: 'card hub-card', style: { '--c': c.color } },
      h('h2', null, h('span', { class: 'hub-dot' }), c.name),
      h(
        'ul',
        { class: 'hub-list' },
        GAMES.filter((g) => g.cat === key).map((g) =>
          h(
            'li',
            { class: 'hub-row' },
            h(
              'a',
              { class: 'hub-game', href: `?thu=${g.id}`, title: 'Chơi đủ 5 mức' },
              h('span', { class: 'hub-ico' }, emo(g.icon)),
              h('span', { class: 'hub-name' }, g.name)
            ),
            h(
              'span',
              { class: 'hub-lv' },
              LEVELS.map((L, i) =>
                h('a', { class: 'hub-pill', href: `?thu=${g.id}&muc=${i + 1}`, style: { '--lc': L.color }, title: `Mức ${i + 1}: ${L.label}` }, i + 1)
              )
            )
          )
        )
      )
    )
  );
  screen(
    'hub',
    topBar(),
    h(
      'div',
      { class: 'home-hero' },
      h('h1', { class: 'hero-title' }, 'Thử ', h('span', { class: 'mark' }, 'từng trò')),
      h('p', { class: 'hero-sub' }, 'Bấm tên trò để chơi đủ 5 mức, hoặc bấm số để vào thẳng mức đó. Không ghi lên bảng vàng.')
    ),
    h('div', { class: 'hub-grid' }, cards)
  );
}

// ============================================================ một lượt chơi
function pickGames(seed) {
  const r = new Rng(hashSeed(seed, 'chon-tro'));
  return r.shuffle(GAMES.map((g) => g.id)).slice(0, TOTAL_LEVELS);
}

function newRun({ seed, mode, ids, round = 0, startLevel = 0 }) {
  return { seed, mode, ids: ids || pickGames(seed), level: startLevel, startLevel, times: [], round, done: false };
}

function startSolo() {
  run = newRun({ seed: randomSeed(), mode: 'solo' });
  showReveal();
}

function ruleText(g, level) {
  return typeof g.rules === 'function' ? g.rules(level) : g.rules;
}

// Thẻ giới thiệu trò của ải (trước khi đồng hồ chạy)
function showReveal({ startAt } = {}) {
  const i = run.level;
  const g = gameById(run.ids[i]);
  const L = LEVELS[i];
  const limit = g.limits[i] * 1000;
  const btn = h('button', { class: 'btn btn-big', type: 'button' }, 'Sẵn sàng');
  const wait = h('p', { class: 'reveal-wait' });
  screen(
    'reveal',
    topBar(),
    room ? roomStrip() : null,
    h(
      'div',
      { class: 'reveal-wrap' },
      levelDots(i),
      h(
        'div',
        { class: 'card reveal-card', style: { '--c': L.color } },
        h(
          'div',
          { class: 'reveal-top' },
          h('span', { class: 'lv-badge' }, `Ải ${i + 1}/5 · ${L.label}`),
          h('span', { class: 'cat-chip', style: { '--c': CATS[g.cat].color } }, CATS[g.cat].name)
        ),
        h('div', { class: 'reveal-icon' }, emo(g.icon)),
        h('h1', { class: 'reveal-name' }, g.name),
        h('p', { class: 'reveal-rules' }, ruleText(g, i + 1)),
        h(
          'p',
          { class: 'reveal-goal' },
          h('span', null, h('b', null, 'Qua ải: '), g.goal ? g.goal(i + 1) : 'chơi xong trò này'),
          h('span', { class: 'reveal-time', title: 'Thời gian tối đa của ải này' }, fmt(limit))
        ),
        startAt ? wait : btn
      )
    )
  );
  sound.play('stage');
  if (room) api.sendProgress(room.code, { level: i + 1, cleared: run.times.length, totalMs: sum(run.times), state: 'break' });

  if (!startAt) {
    btn.onclick = () => {
      btn.disabled = true;
      sound.unlockAudio();
      countdownThenPlay();
    };
    btn.focus({ preventScroll: true });
    return;
  }
  // Phòng: cùng xuất phát theo giờ server
  const target = startAt - (room?.offset || 0);
  const myRun = run;
  let counted = 4;
  const tick = () => {
    if (run !== myRun || document.body.dataset.screen !== 'reveal') return;
    const left = target - Date.now();
    if (left <= 0) return play();
    const sec = Math.ceil(left / 1000);
    if (sec <= 3 && sec < counted) {
      counted = sec;
      sound.play('count');
      showCount(String(sec));
    }
    wait.textContent = sec > 3 ? `Cả phòng xuất phát sau ${sec} giây…` : 'Chuẩn bị…';
    setTimeout(tick, 100);
  };
  tick();
}

async function countdownThenPlay() {
  const myRun = run;
  for (const n of ['3', '2', '1']) {
    sound.play('count');
    showCount(n);
    await sleep(650);
    if (run !== myRun) return hideCount();
  }
  play();
}

const sum = (a) => a.reduce((x, y) => x + y, 0);

function buildHud(i, g) {
  const goal = h('span', { class: 'hud-goal', hidden: true });
  const info = h('span', { class: 'hud-info' });
  const clock = h('span', { class: 'hud-clock' }, '0:00');
  const quit = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Bỏ cuộc' }, icon('flag'));
  const bar = h('span', { class: 'hud-bar', 'aria-hidden': 'true' });
  const el = h(
    'header',
    { class: 'hud', style: { '--c': LEVELS[i].color } },
    h(
      'div',
      { class: 'hud-l' },
      h('span', { class: 'lv-badge' }, `Ải ${i + 1}/5`),
      h('span', { class: 'hud-game' }, emo(g.icon), h('span', { class: 'hud-gname' }, g.name))
    ),
    h('div', { class: 'hud-m' }, goal, info),
    h('div', { class: 'hud-r' }, clock, muteBtn(), quit),
    bar
  );
  let lastSec = null;
  let lastDone = null;
  return {
    el,
    quit,
    goal(d, t) {
      goal.hidden = t == null;
      goal.textContent = t == null ? '' : `${d}/${t}`;
      bar.style.setProperty('--p', t ? Math.min(1, d / t) : 0);
      // số tiến độ nảy lên khi tăng, lắc nhẹ khi bị trừ
      if (lastDone != null && t != null && d !== lastDone && !REDUCED()) {
        goal.getAnimations().forEach((a) => a.cancel());
        goal.animate(
          d > lastDone
            ? [{ transform: 'scale(1)' }, { transform: 'scale(1.22)' }, { transform: 'scale(1)' }]
            : [{ transform: 'translateX(0)', background: '#ffb3b3' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }],
          { duration: d > lastDone ? 260 : 300, easing: d > lastDone ? 'cubic-bezier(0.34, 1.45, 0.64, 1)' : 'ease-out' }
        );
      }
      lastDone = t == null ? null : d;
    },
    info(t) {
      info.textContent = t || '';
    },
    clock(ms) {
      const sec = Math.ceil(ms / 1000);
      if (sec === lastSec) return;
      lastSec = sec;
      clock.textContent = fmt(sec * 1000);
      clock.classList.toggle('low', sec <= 10);
      if (sec <= 10 && sec > 0) sound.play('tick');
    },
  };
}

function abortPlay() {
  clearInterval(clockTimer);
  clockTimer = null;
  currentCtx?.dispose();
  currentCtx = null;
}

function play() {
  abortPlay();
  const i = run.level;
  const g = gameById(run.ids[i]);
  const limitMs = g.limits[i] * 1000;
  const hud = buildHud(i, g);
  const stage = h('main', { class: 'stage', 'data-game': g.id });
  screen('play', hud.el, room ? roomStrip(true) : null, stage);
  sound.setInstrument(g.cat);
  bigOverlay('Chạy!', 'go', 600);
  sound.play('go');

  const myRun = run;
  let t0 = 0;
  let ended = false;
  const finish = async (won, quit = false) => {
    if (ended || run !== myRun) return;
    ended = true;
    const elapsed = Math.min(performance.now() - t0, limitMs);
    abortPlay();
    if (won) {
      run.times.push(Math.round(elapsed));
      run.level++;
      const last = run.level >= TOTAL_LEVELS || run.mode === 'test-one';
      const finale = run.level >= TOTAL_LEVELS;
      sound.play(finale ? 'victory' : 'levelClear');
      if (finale) fireworks();
      else confetti();
      bigOverlay(finale ? 'Về đích!' : 'Qua ải!', 'win', 1300);
      await sleep(1300);
      if (run !== myRun) return;
      if (last) endRun(run.mode === 'test-one' || run.level >= TOTAL_LEVELS);
      else showBreak();
    } else {
      sound.play('gameOver');
      bigOverlay(quit ? 'Bỏ cuộc' : 'Hết giờ!', 'lose', 1400);
      await sleep(1400);
      if (run !== myRun) return;
      endRun(false);
    }
  };

  const ctx = createCtx({ stage, level: i + 1, rng: new Rng(hashSeed(run.seed, i, g.id)), hud, onWin: () => finish(true) });
  currentCtx = ctx;
  sound.resetMelody();
  hud.quit.onclick = async () => {
    if (await confirmBox('Bỏ cuộc ở ải này? Lượt chơi dừng luôn ở đây.', 'Bỏ cuộc')) finish(false, true);
  };
  try {
    g.mount(ctx);
  } catch (e) {
    console.error(e);
    toast('Trò này bị lỗi, tính bạn qua ải');
    setTimeout(() => finish(true), 800);
  }
  t0 = performance.now();
  hud.clock(limitMs);
  clockTimer = setInterval(() => {
    const left = limitMs - (performance.now() - t0);
    hud.clock(left);
    if (left <= 0) finish(false);
  }, 100);
  if (room) api.sendProgress(room.code, { level: i + 1, cleared: run.times.length, totalMs: sum(run.times), state: 'playing' });
}

function showBreak() {
  const i = run.level; // ải sắp chơi (0-based)
  const L = LEVELS[i];
  const last = run.times[run.times.length - 1];
  screen(
    'break',
    topBar(),
    room ? roomStrip() : null,
    h(
      'div',
      { class: 'reveal-wrap' },
      levelDots(i),
      h(
        'div',
        { class: 'card break-card' },
        h('p', { class: 'break-kicker' }, `Qua ải ${i}`),
        h('p', { class: 'break-time' }, fmtFine(last)),
        h('p', { class: 'break-total' }, 'Tổng thời gian: ', h('b', null, fmtFine(sum(run.times)))),
        h(
          'div',
          { class: 'next-box', style: { '--c': L.color } },
          h('span', { class: 'next-q' }, '?'),
          h('div', null, h('b', null, `Ải ${i + 1} · ${L.label}`), h('small', null, 'Trò tiếp theo là bí mật. Cứ nghỉ thoải mái, đồng hồ đang dừng.'))
        ),
        h('button', { class: 'btn btn-big', type: 'button', onclick: () => showReveal() }, `Vào ải ${i + 1}`)
      )
    )
  );
  if (room) api.sendProgress(room.code, { level: i + 1, cleared: run.times.length, totalMs: sum(run.times), state: 'break' });
}

async function endRun(won) {
  run.done = true;
  const levels = run.times.length;
  const totalMs = sum(run.times);
  const failedAt = won ? -1 : run.level;
  const myRun = run;
  if (room) api.sendProgress(room.code, { level: run.level + (won ? 0 : 1), cleared: levels, totalMs, state: won ? 'won' : 'lost' });

  const rankLine = h('p', { class: 'result-rank' });
  const title = won ? 'Về đích!' : levels === 0 ? 'Chưa qua ải nào' : `Dừng ở ải ${run.level + 1}`;
  const rows = run.ids.slice(run.startLevel, run.startLevel + Math.max(levels + (won ? 0 : 1), 0)).map((id, k) => {
    const g = gameById(id);
    const t = run.times[k];
    const idx = run.startLevel + k;
    return h(
      'li',
      { class: `res-row${t == null ? ' fail' : ''}`, style: { '--c': LEVELS[idx].color } },
      h('span', { class: 'res-lv' }, idx + 1),
      h('span', { class: 'res-ico' }, emo(g.icon)),
      h('span', { class: 'res-name' }, g.name),
      h('span', { class: 'res-time' }, t == null ? 'Hết giờ' : fmtFine(t))
    );
  });

  const buttons = [];
  if (room) {
    if (room.data?.room?.hostId === api.playerId())
      buttons.push(h('button', { class: 'btn btn-big', type: 'button', onclick: () => doResetRoom() }, 'Ván mới cho cả phòng'));
    else buttons.push(h('p', { class: 'muted' }, 'Chờ chủ phòng mở ván mới…'));
    buttons.push(h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => goHome() }, icon('door'), ' Rời phòng'));
  } else if (run.mode === 'solo') {
    buttons.push(h('button', { class: 'btn btn-big', type: 'button', onclick: () => startSolo() }, 'Chơi lượt mới'));
    buttons.push(h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => goHome() }, 'Trang chủ'));
  } else {
    buttons.push(h('button', { class: 'btn btn-big', type: 'button', onclick: () => location.reload() }, 'Thử lại'));
    buttons.push(h('a', { class: 'btn btn-ghost', href: '?thu' }, 'Danh sách trò'));
  }

  screen(
    'result',
    topBar(),
    room ? roomStrip() : null,
    h(
      'div',
      { class: 'result-grid' },
      h(
        'section',
        { class: `card result-card ${won ? 'won' : 'lost'}` },
        h('div', { class: 'result-ico' }, emo(won ? '🏆' : levels >= 3 ? '💪' : '🐢')),
        h('h1', null, title),
        h('p', { class: 'result-sum' }, h('b', null, `${levels}/5 ải`), ', tổng ', h('b', null, fmtFine(totalMs))),
        rankLine,
        levelDots(run.level, failedAt),
        h('ol', { class: 'res-list' }, rows),
        h('div', { class: 'actions' }, buttons)
      ),
      room ? roomBoardCard() : null,
      boardCard()
    )
  );

  if (run.mode === 'test' || run.mode === 'test-one') {
    rankLine.textContent = 'Đang chơi thử nên không ghi lên bảng vàng.';
    return;
  }
  if (levels < 1) {
    rankLine.textContent = 'Qua được 1 ải là có tên trên bảng vàng.';
    return;
  }
  rankLine.textContent = 'Đang ghi kết quả…';
  const res = await api.submitRun({
    name: me.name,
    avatar: me.avatar,
    levels,
    totalMs,
    levelMs: run.times,
    games: run.ids,
    room: room?.code || null,
  });
  if (run !== myRun) return;
  if (res?.error) rankLine.textContent = `Chưa ghi được kết quả. ${res.error}`;
  else if (res?.rank) rankLine.textContent = res.rank <= 5 ? `Bạn đang đứng hạng ${res.rank} bảng vàng` : `Lượt tốt nhất của bạn đang ở hạng ${res.rank}`;
  boardTick?.();
}

// ============================================================ phòng riêng
function playerStatus(p) {
  switch (p.state) {
    case 'playing':
      return `Ải ${p.level}`;
    case 'break':
      return p.cleared ? `Qua ${p.cleared} ải` : 'Sắp chạy';
    case 'won':
      return `Về đích ${fmt(p.totalMs)}`;
    case 'lost':
      return `Dừng ải ${p.level}`;
    default:
      return 'Đang chờ';
  }
}

const roomSort = (a, b) =>
  b.cleared - a.cleared || (b.state === 'won') - (a.state === 'won') || a.totalMs - b.totalMs || a.joinedAt - b.joinedAt;

function activePlayers() {
  return (room?.data?.players || []).filter((p) => p.state !== 'left');
}

function roomStrip(compact = false) {
  const el = h('div', { class: `room-strip${compact ? ' compact' : ''}` });
  const draw = () => {
    const pid = api.playerId();
    const ps = [...activePlayers()].sort(roomSort);
    el.replaceChildren(
      h('span', { class: 'room-tag' }, `Phòng ${room.code}`),
      ...ps.map((p) =>
        h(
          'span',
          { class: `rp rp-${p.state}${p.pid === pid ? ' me' : ''}`, title: p.name },
          emo(p.avatar),
          h('span', { class: 'rp-name' }, p.name),
          h('span', { class: 'rp-st' }, playerStatus(p))
        )
      )
    );
  };
  draw();
  roomViews.set(draw, el);
  return el;
}

function roomBoardCard() {
  const list = h('ol', { class: 'lb' });
  const draw = () => {
    const ps = [...activePlayers()].sort(roomSort);
    settle(
      list,
      ps.map((p, i) =>
        h(
          'li',
          { class: `lb-row${p.pid === api.playerId() ? ' mine' : ''} rank-${i + 1}` },
          h('span', { class: 'lb-rank' }, i + 1),
          h('span', { class: 'lb-ava' }, emo(p.avatar)),
          h('span', { class: 'lb-name' }, p.name),
          h('span', { class: `lb-lv${p.state === 'won' ? ' fin' : ''}` }, playerStatus(p)),
          h('span', { class: 'lb-time' }, fmtFine(p.totalMs))
        )
      ),
      ps.map((p) => p.pid)
    );
  };
  draw();
  roomViews.set(draw, list);
  return h('section', { class: 'card lb-card room-card' }, h('h2', null, `Bảng phòng ${room.code}`), list);
}

function inviteLink(code) {
  return `${location.origin}${location.pathname}?phong=${code}`;
}

async function doCreateRoom(btn) {
  btn.disabled = true;
  try {
    const d = await api.createRoom({ pid: api.playerId(), name: me.name, avatar: me.avatar });
    enterRoom(d);
  } catch (e) {
    toast(e.noServer ? 'Phòng riêng chưa mở được lúc này, bạn thử lại sau nhé.' : e.message);
  } finally {
    btn.disabled = false;
  }
}

async function doJoinRoom(code, btn) {
  code = String(code || '').toUpperCase().trim();
  if (!/^[A-Z0-9]{4}$/.test(code)) return toast('Mã phòng gồm 4 ký tự');
  btn.disabled = true;
  try {
    const d = await api.joinRoom(code, { pid: api.playerId(), name: me.name, avatar: me.avatar });
    enterRoom(d);
  } catch (e) {
    toast(e.noServer ? 'Phòng riêng chưa mở được lúc này, bạn thử lại sau nhé.' : e.message);
  } finally {
    btn.disabled = false;
  }
}

function enterRoom(d) {
  room = { code: d.room.code, data: d, offset: d.now - Date.now(), round: d.room.round, timer: null };
  history.replaceState(null, '', `?phong=${room.code}`);
  clearInterval(room.timer);
  room.timer = setInterval(pollRoom, ROOM_POLL_MS);
  if (d.room.status === 'playing' && d.me && d.me.state !== 'lobby') {
    // vào lại giữa chừng (tải lại trang): xem như đã rời ván này
    renderLobby();
  } else renderLobby();
}

function leaveRoom() {
  if (!room) return;
  clearInterval(room.timer);
  api.leaveRoom(room.code);
  room = null;
  history.replaceState(null, '', location.pathname);
  params.delete('phong');
}

async function pollRoom() {
  if (!room || document.visibilityState === 'hidden') return;
  const code = room.code;
  try {
    const d = await api.getRoom(code);
    if (!room || room.code !== code) return;
    onRoomData(d);
  } catch (e) {
    if (e.status === 404 && room?.code === code) {
      leaveRoom();
      abortPlay();
      renderHome();
      toast('Phòng không còn nữa');
    }
  }
}

function onRoomData(d) {
  room.data = d;
  room.offset = d.now - Date.now();
  const r = d.room;
  const scr = document.body.dataset.screen;
  if (r.status === 'playing' && scr === 'lobby' && (!run || run.round !== r.round)) {
    room.round = r.round;
    run = newRun({ seed: r.seed, mode: 'room', round: r.round });
    showReveal({ startAt: r.startAt });
    return;
  }
  if (r.status === 'lobby' && r.round !== room.round && (!run || run.done)) {
    room.round = r.round;
    run = null;
    renderLobby();
    toast('Chủ phòng đã mở ván mới');
    return;
  }
  room.round = r.round;
  for (const f of roomViews.keys()) f();
}

async function doResetRoom() {
  try {
    const d = await api.resetRoom(room.code);
    onRoomData(d);
  } catch (e) {
    toast(e.message);
  }
}

function renderLobby() {
  run = null;
  const code = room.code;
  const list = h('ul', { class: 'players' });
  const count = h('span', { class: 'p-count' });
  const startBtn = h('button', { class: 'btn btn-big', type: 'button' }, 'Bắt đầu cả phòng');
  const waitTxt = h('p', { class: 'muted wait-host' }, 'Chờ chủ phòng bấm bắt đầu…');
  startBtn.onclick = async () => {
    startBtn.disabled = true;
    sound.unlockAudio();
    try {
      onRoomData(await api.startRoom(code));
    } catch (e) {
      toast(e.message);
      startBtn.disabled = false;
    }
  };
  const draw = () => {
    const d = room.data;
    const pid = api.playerId();
    const ps = activePlayers();
    const isHost = d.room.hostId === pid;
    count.textContent = `${ps.length}/${ROOM_MAX}`;
    settle(
      list,
      ps.map((p) =>
        h(
          'li',
          { class: `pl${p.pid === pid ? ' me' : ''}` },
          emo(p.avatar),
          h('span', { class: 'pl-name' }, p.name),
          p.pid === d.room.hostId ? h('span', { class: 'pl-host', title: 'Chủ phòng' }, icon('crown'), 'Chủ phòng') : null,
          p.pid === pid ? h('span', { class: 'pl-me' }, 'Bạn') : null
        )
      ),
      ps.map((p) => p.pid)
    );
    startBtn.hidden = !isHost;
    waitTxt.hidden = isHost;
    if (d.room.status === 'playing') {
      waitTxt.hidden = false;
      waitTxt.textContent = 'Cả phòng đang chơi ván này, chờ ván sau nhé…';
      startBtn.hidden = true;
    }
  };
  const copyBtn = h(
    'button',
    {
      class: 'btn btn-ghost',
      type: 'button',
      onclick: async () => {
        try {
          await navigator.clipboard.writeText(inviteLink(code));
          toast('Đã chép link mời');
        } catch {
          toast(inviteLink(code), 5000);
        }
      },
    },
    icon('copy'),
    ' Chép link mời'
  );
  screen(
    'lobby',
    topBar(),
    h(
      'div',
      { class: 'lobby-grid' },
      h(
        'section',
        { class: 'card lobby-card' },
        h('p', { class: 'lobby-kicker' }, 'Mã phòng'),
        h('p', { class: 'room-code' }, code.split('').map((c) => h('span', null, c))),
        h('div', { class: 'row' }, copyBtn),
        h('h2', null, 'Người chơi ', count),
        list,
        startBtn,
        waitTxt,
        h('button', { class: 'btn btn-ghost btn-small', type: 'button', onclick: () => goHome() }, icon('door'), ' Rời phòng')
      ),
      h(
        'section',
        { class: 'card how-card' },
        h('h2', null, 'Trong phòng'),
        h(
          'ul',
          { class: 'how' },
          h('li', null, 'Cả phòng gặp đúng 5 trò giống nhau, bàn chơi cũng giống nhau.'),
          h('li', null, 'Chủ phòng bấm bắt đầu là mọi người cùng chạy.'),
          h('li', null, 'Giữa các ải nghỉ bao lâu cũng được, đồng hồ chỉ chạy lúc đang chơi.'),
          h('li', null, 'Kết quả vẫn lên bảng vàng chung.')
        )
      )
    )
  );
  draw();
  roomViews.set(draw, list);
}

// ============================================================ khởi động
window.addEventListener('beforeunload', (e) => {
  if (run && !run.done && run.mode !== 'test' && run.mode !== 'test-one') {
    e.preventDefault();
    e.returnValue = '';
  }
});
window.addEventListener('pagehide', () => {
  if (room) api.leaveRoom(room.code);
});
// Điện thoại, iPad: không zoom; lỡ bị phóng to thì vẫn thu nhỏ lại được (xem core/no-zoom.js)
installNoZoom();

function boot() {
  // Chế độ thử trên máy: ?thu (danh sách trò), ?thu=ten-tro (5 ải cùng 1 trò) hoặc ?thu=ten-tro&muc=3 (chỉ 1 ải)
  const test = params.get('thu');
  if (isLocal && test && gameById(test)) {
    const muc = Number(params.get('muc'));
    if (muc >= 1 && muc <= 5) {
      run = newRun({ seed: randomSeed(), mode: 'test-one', ids: Array(5).fill(test), startLevel: muc - 1 });
    } else run = newRun({ seed: randomSeed(), mode: 'test', ids: Array(5).fill(test) });
    if (!me.name) me.name = 'Thử';
    showReveal();
    return;
  }
  if (isLocal && params.has('thu')) {
    renderTestHub();
    return;
  }
  renderHome();
}
boot();
