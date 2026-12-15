// Phòng riêng: /api/rooms/...
// POST /api/rooms/new              { pid, name, avatar }   -> tạo phòng
// GET  /api/rooms/ABCD?pid=...                              -> trạng thái phòng (người chơi hỏi mỗi 2 giây)
// POST /api/rooms/ABCD/join        { pid, name, avatar }
// POST /api/rooms/ABCD/start       { pid }                  -> chủ phòng bắt đầu
// POST /api/rooms/ABCD/progress    { pid, level, cleared, totalMs, state }
// POST /api/rooms/ABCD/reset       { pid }                  -> chủ phòng mở ván mới
// POST /api/rooms/ABCD/leave       { pid }
import { json, fail, cleanName, cleanAvatar, readJson, LEVEL_MAX_MS } from '../../../lib/server.js';

const MAX_PLAYERS = 10;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // bỏ I, L, O, 0, 1 cho khỏi nhầm
const START_DELAY_MS = 8000; // bấm bắt đầu xong 8 giây sau cả phòng cùng chạy
const ONLINE_MS = 25000; // quá 25 giây không hỏi server coi như đã rời
const TOUCH_EVERY_MS = 8000; // chỉ ghi "vừa thấy" mỗi 8 giây cho đỡ tốn lượt ghi D1
const ROOM_TTL_MS = 24 * 3600 * 1000;
const PROGRESS_STATES = ['playing', 'break', 'won', 'lost'];

const validPid = (v) => typeof v === 'string' && /^[a-z0-9]{6,24}$/.test(v);

function randomCode() {
  const buf = crypto.getRandomValues(new Uint8Array(4));
  return Array.from(buf, (b) => ALPHABET[b % ALPHABET.length]).join('');
}
const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];

async function loadRoom(DB, code) {
  return DB.prepare('SELECT * FROM rooms WHERE code = ?').bind(code).first();
}

async function activeCount(DB, code, now) {
  const r = await DB.prepare("SELECT COUNT(*) AS n FROM room_players WHERE code = ? AND state != 'left' AND seen_at > ?")
    .bind(code, now - ONLINE_MS)
    .first();
  return r?.n ?? 0;
}

// Nếu chủ phòng đã rời / mất kết nối thì trao quyền cho người vào sớm nhất còn ở lại
async function ensureHost(DB, room, now) {
  const host = await DB.prepare('SELECT state, seen_at FROM room_players WHERE code = ? AND pid = ?')
    .bind(room.code, room.host_id)
    .first();
  if (host && host.state !== 'left' && host.seen_at > now - ONLINE_MS) return room;
  const next = await DB.prepare(
    "SELECT pid FROM room_players WHERE code = ? AND state != 'left' AND seen_at > ? ORDER BY joined_at ASC LIMIT 1"
  )
    .bind(room.code, now - ONLINE_MS)
    .first();
  if (!next) return room;
  await DB.prepare('UPDATE rooms SET host_id = ?, updated_at = ? WHERE code = ?').bind(next.pid, now, room.code).run();
  return { ...room, host_id: next.pid };
}

async function snapshot(DB, code, pid, now) {
  const room = await loadRoom(DB, code);
  if (!room) return null;
  const { results } = await DB.prepare('SELECT * FROM room_players WHERE code = ? ORDER BY joined_at ASC').bind(code).all();
  const players = results
    .filter((p) => p.state !== 'left')
    .filter((p) => p.seen_at > now - ONLINE_MS || p.state === 'won' || p.state === 'lost')
    .map((p) => ({
      pid: p.pid,
      name: p.name,
      avatar: p.avatar,
      level: p.level,
      cleared: p.cleared,
      totalMs: p.total_ms,
      state: p.state,
      joinedAt: p.joined_at,
      online: p.seen_at > now - ONLINE_MS,
    }));
  return {
    room: {
      code: room.code,
      hostId: room.host_id,
      round: room.round,
      status: room.status,
      startAt: room.start_at,
      seed: room.status === 'playing' ? room.seed : null,
    },
    players,
    me: players.find((p) => p.pid === pid) || null,
    now,
  };
}

async function cleanup(DB, now) {
  const old = now - ROOM_TTL_MS;
  await DB.prepare('DELETE FROM room_players WHERE code IN (SELECT code FROM rooms WHERE updated_at < ?)').bind(old).run();
  await DB.prepare('DELETE FROM rooms WHERE updated_at < ?').bind(old).run();
}

export async function onRequest({ request, env, params }) {
  const DB = env.DB;
  if (!DB) return fail('Chưa gắn cơ sở dữ liệu D1 (binding DB)', 503);
  const parts = Array.isArray(params.path) ? params.path : [params.path].filter(Boolean);
  const method = request.method;
  const now = Date.now();

  // ---------------------------------------------------------------- tạo phòng
  if (parts[0] === 'new' && parts.length === 1) {
    if (method !== 'POST') return fail('Sai phương thức', 405);
    const body = await readJson(request);
    const name = cleanName(body?.name);
    if (!validPid(body?.pid) || !name) return fail('Thiếu tên hoặc mã người chơi');
    if (Math.random() < 0.1) await cleanup(DB, now);
    let code = null;
    for (let i = 0; i < 12 && !code; i++) {
      const c = randomCode();
      if (!(await loadRoom(DB, c))) code = c;
    }
    if (!code) return fail('Không tạo được mã phòng, thử lại nhé', 503);
    await DB.prepare(
      "INSERT INTO rooms (code, host_id, seed, round, status, start_at, created_at, updated_at) VALUES (?, ?, ?, 1, 'lobby', NULL, ?, ?)"
    )
      .bind(code, body.pid, randomSeed(), now, now)
      .run();
    await DB.prepare(
      "INSERT INTO room_players (code, pid, name, avatar, joined_at, seen_at, state) VALUES (?, ?, ?, ?, ?, ?, 'lobby')"
    )
      .bind(code, body.pid, name, cleanAvatar(body.avatar), now, now)
      .run();
    return json(await snapshot(DB, code, body.pid, now));
  }

  const code = String(parts[0] || '').toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(code)) return fail('Mã phòng không hợp lệ', 404);
  let room = await loadRoom(DB, code);
  if (!room) return fail('Không tìm thấy phòng này', 404);
  const action = parts[1] || '';

  // ---------------------------------------------------------------- xem phòng
  if (!action) {
    if (method !== 'GET') return fail('Sai phương thức', 405);
    const pid = new URL(request.url).searchParams.get('pid');
    if (validPid(pid)) {
      await DB.prepare("UPDATE room_players SET seen_at = ? WHERE code = ? AND pid = ? AND state != 'left' AND seen_at < ?")
        .bind(now, code, pid, now - TOUCH_EVERY_MS)
        .run();
    }
    await ensureHost(DB, room, now);
    return json(await snapshot(DB, code, pid, now));
  }

  if (method !== 'POST') return fail('Sai phương thức', 405);
  const body = (await readJson(request)) || {};
  const pid = body.pid;
  if (!validPid(pid)) return fail('Thiếu mã người chơi');
  const player = await DB.prepare('SELECT * FROM room_players WHERE code = ? AND pid = ?').bind(code, pid).first();

  switch (action) {
    case 'join': {
      const name = cleanName(body.name);
      if (!name) return fail('Thiếu tên');
      const avatar = cleanAvatar(body.avatar);
      if (player && player.state !== 'left') {
        await DB.prepare('UPDATE room_players SET name = ?, avatar = ?, seen_at = ? WHERE code = ? AND pid = ?')
          .bind(name, avatar, now, code, pid)
          .run();
      } else {
        if ((await activeCount(DB, code, now)) >= MAX_PLAYERS) return fail(`Phòng đã đủ ${MAX_PLAYERS} người`, 409);
        await DB.prepare(
          `INSERT INTO room_players (code, pid, name, avatar, joined_at, seen_at, level, cleared, total_ms, state)
           VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0, 'lobby')
           ON CONFLICT (code, pid) DO UPDATE SET name = excluded.name, avatar = excluded.avatar,
             joined_at = excluded.joined_at, seen_at = excluded.seen_at, level = 0, cleared = 0, total_ms = 0, state = 'lobby'`
        )
          .bind(code, pid, name, avatar, now, now)
          .run();
      }
      await DB.prepare('UPDATE rooms SET updated_at = ? WHERE code = ?').bind(now, code).run();
      room = await ensureHost(DB, room, now);
      return json(await snapshot(DB, code, pid, now));
    }

    case 'start': {
      room = await ensureHost(DB, room, now);
      if (room.host_id !== pid) return fail('Chỉ chủ phòng mới bắt đầu được', 403);
      if (room.status !== 'lobby') return fail('Phòng đang chơi rồi', 409);
      await DB.prepare("UPDATE rooms SET status = 'playing', start_at = ?, updated_at = ? WHERE code = ?")
        .bind(now + START_DELAY_MS, now, code)
        .run();
      await DB.prepare(
        "UPDATE room_players SET state = 'break', level = 1, cleared = 0, total_ms = 0 WHERE code = ? AND state != 'left' AND seen_at > ?"
      )
        .bind(code, now - ONLINE_MS)
        .run();
      return json(await snapshot(DB, code, pid, now));
    }

    case 'progress': {
      if (!player || player.state === 'left') return fail('Bạn không ở trong phòng này', 404);
      const level = Math.max(0, Math.min(5, Math.round(Number(body.level) || 0)));
      const cleared = Math.max(0, Math.min(5, Math.round(Number(body.cleared) || 0)));
      const totalMs = Math.max(0, Math.min(5 * LEVEL_MAX_MS, Math.round(Number(body.totalMs) || 0)));
      const state = PROGRESS_STATES.includes(body.state) ? body.state : 'playing';
      await DB.prepare(
        'UPDATE room_players SET level = ?, cleared = ?, total_ms = ?, state = ?, seen_at = ? WHERE code = ? AND pid = ?'
      )
        .bind(level, cleared, totalMs, state, now, code, pid)
        .run();
      return json({ ok: true });
    }

    case 'reset': {
      room = await ensureHost(DB, room, now);
      if (room.host_id !== pid) return fail('Chỉ chủ phòng mới mở ván mới được', 403);
      await DB.prepare(
        "UPDATE rooms SET status = 'lobby', start_at = NULL, seed = ?, round = round + 1, updated_at = ? WHERE code = ?"
      )
        .bind(randomSeed(), now, code)
        .run();
      await DB.prepare(
        "UPDATE room_players SET state = 'lobby', level = 0, cleared = 0, total_ms = 0 WHERE code = ? AND state != 'left'"
      )
        .bind(code)
        .run();
      return json(await snapshot(DB, code, pid, now));
    }

    case 'leave': {
      if (player) {
        await DB.prepare("UPDATE room_players SET state = 'left' WHERE code = ? AND pid = ?").bind(code, pid).run();
      }
      const left = await DB.prepare("SELECT COUNT(*) AS n FROM room_players WHERE code = ? AND state != 'left'").bind(code).first();
      if (!left || left.n === 0) {
        await DB.prepare('DELETE FROM room_players WHERE code = ?').bind(code).run();
        await DB.prepare('DELETE FROM rooms WHERE code = ?').bind(code).run();
      } else if (room.host_id === pid) {
        await ensureHost(DB, { ...room, host_id: '__gone__' }, now);
      }
      return json({ ok: true });
    }

    default:
      return fail('Không có thao tác này', 404);
  }
}
