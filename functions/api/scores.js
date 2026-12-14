// /api/scores
// GET  -> Top 5 (mỗi tên 1 dòng tốt nhất): nhiều ải hơn đứng trên, bằng ải thì ít thời gian hơn đứng trên
// POST -> ghi 1 lượt chơi { name, avatar, levels, totalMs, levelMs[], games[], room }
import {
  json, fail, cleanName, cleanAvatar, nameKey, ipHash, readJson,
  GAME_IDS, LEVEL_MIN_MS, LEVEL_MAX_MS, TOTAL_LEVELS,
} from '../../lib/server.js';

const TOP_N = 5;

const BEST_PER_NAME = `
  SELECT name, avatar, levels, total_ms, created_at FROM (
    SELECT name, avatar, levels, total_ms, created_at,
           ROW_NUMBER() OVER (PARTITION BY name_key ORDER BY levels DESC, total_ms ASC, created_at ASC) AS rn
      FROM runs
  ) WHERE rn = 1`;

export async function onRequestGet({ env }) {
  if (!env.DB) return fail('Chưa gắn cơ sở dữ liệu D1 (binding DB)', 503);
  const { results } = await env.DB.prepare(`${BEST_PER_NAME} ORDER BY levels DESC, total_ms ASC, created_at ASC LIMIT ?`)
    .bind(TOP_N)
    .all();
  return json({ entries: results });
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return fail('Chưa gắn cơ sở dữ liệu D1 (binding DB)', 503);
  const body = await readJson(request);
  if (!body) return fail('Dữ liệu không hợp lệ');

  const name = cleanName(body.name);
  const avatar = cleanAvatar(body.avatar);
  const levels = Number(body.levels);
  const levelMs = Array.isArray(body.levelMs) ? body.levelMs.map((x) => Math.round(Number(x))) : [];
  const totalMs = Math.round(Number(body.totalMs));
  const games = Array.isArray(body.games) ? body.games.map(String) : [];
  const room = /^[A-Z0-9]{4}$/.test(body.room || '') ? body.room : null;

  if (!name) return fail('Thiếu tên');
  if (!Number.isInteger(levels) || levels < 1 || levels > TOTAL_LEVELS) return fail('Số ải không hợp lệ');
  if (levelMs.length !== levels || levelMs.some((t) => !Number.isFinite(t) || t < LEVEL_MIN_MS || t > LEVEL_MAX_MS))
    return fail('Thời gian từng ải không hợp lệ');
  if (Math.abs(levelMs.reduce((a, b) => a + b, 0) - totalMs) > 5) return fail('Tổng thời gian không khớp');
  if (games.length !== TOTAL_LEVELS || new Set(games).size !== TOTAL_LEVELS || games.some((g) => !GAME_IDS.includes(g)))
    return fail('Danh sách trò không hợp lệ');

  // Chống gửi dồn dập: mỗi địa chỉ IP tối đa 1 lượt / 5 giây
  const ip = await ipHash(request, env);
  const now = Date.now();
  const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM runs WHERE ip_hash = ? AND created_at > ?')
    .bind(ip, now - 5000)
    .first();
  if (recent && recent.n > 0) return fail('Gửi quá nhanh, thử lại sau vài giây', 429);

  const key = nameKey(name);
  await env.DB.prepare(
    `INSERT INTO runs (name, name_key, avatar, levels, total_ms, level_ms, games, room, ip_hash, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(name, key, avatar, levels, totalMs, JSON.stringify(levelMs), JSON.stringify(games), room, ip, now)
    .run();

  // Hạng của thành tích tốt nhất của tên này
  const best = await env.DB.prepare(
    'SELECT levels, total_ms, created_at FROM runs WHERE name_key = ? ORDER BY levels DESC, total_ms ASC, created_at ASC LIMIT 1'
  )
    .bind(key)
    .first();
  const better = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM (${BEST_PER_NAME})
      WHERE levels > ?1 OR (levels = ?1 AND total_ms < ?2) OR (levels = ?1 AND total_ms = ?2 AND created_at < ?3)`
  )
    .bind(best.levels, best.total_ms, best.created_at)
    .first();
  return json({ rank: (better?.n ?? 0) + 1, best: { levels: best.levels, total_ms: best.total_ms } });
}
