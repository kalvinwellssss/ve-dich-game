// Nói chuyện với server Cloudflare (/api/scores, /api/rooms/...).
// Nếu không có server (mở file tĩnh trên máy) thì bảng xếp hạng lưu tạm trên trình duyệt,
// còn phòng riêng thì không dùng được.

const LOCAL_KEY = 've-dich-local-runs';
export const TOP_N = 5;

let mode = 'unknown'; // 'online' | 'local'
export const getMode = () => mode;

// Mỗi tab trình duyệt là 1 người chơi (để thử nhiều người trên 1 máy được)
export function playerId() {
  let id = sessionStorage.getItem('ve-dich-pid');
  if (!id) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => (b % 36).toString(36)).join('');
    sessionStorage.setItem('ve-dich-pid', id);
  }
  return id;
}

async function call(path, { method = 'GET', body, keepalive = false } = {}) {
  const res = await fetch(path, {
    method,
    keepalive,
    cache: 'no-store',
    headers: body ? { 'content-type': 'application/json', accept: 'application/json' } : { accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const isJson = (res.headers.get('content-type') || '').includes('application/json');
  const data = isJson ? await res.json() : null;
  if (!isJson) throw Object.assign(new Error('Không có server'), { noServer: true });
  if (!res.ok) throw Object.assign(new Error(data?.error || 'Lỗi server'), { status: res.status });
  return data;
}

// ---------------------------------------------------------------- bảng xếp hạng
export const nameKey = (n) => n.normalize('NFC').trim().toLocaleLowerCase('vi');
const rankSort = (a, b) => b.levels - a.levels || a.total_ms - b.total_ms || a.created_at - b.created_at;

function readLocal() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY)) || [];
  } catch {
    return [];
  }
}

function bestPerName(rows) {
  const best = new Map();
  for (const r of [...rows].sort(rankSort)) {
    const k = nameKey(r.name);
    if (!best.has(k)) best.set(k, r);
  }
  return [...best.values()].sort(rankSort);
}

export async function fetchTop() {
  if (mode !== 'local') {
    try {
      const data = await call('/api/scores');
      mode = 'online';
      return data.entries;
    } catch (e) {
      if (mode === 'unknown' && e.noServer) mode = 'local';
      else if (mode === 'online') throw e;
      else mode = 'local';
    }
  }
  return bestPerName(readLocal()).slice(0, TOP_N);
}

// entry: { name, avatar, levels, totalMs, levelMs[], games[], room }
// Trả về { rank } (hạng của tên này sau lượt chơi)
export async function submitRun(entry) {
  if (mode === 'unknown') await fetchTop().catch(() => {});
  if (mode === 'online') {
    try {
      return await call('/api/scores', { method: 'POST', body: entry });
    } catch (e) {
      if (!e.noServer) return { error: e.message };
    }
  }
  const all = readLocal();
  all.push({ name: entry.name, avatar: entry.avatar, levels: entry.levels, total_ms: entry.totalMs, created_at: Date.now() });
  localStorage.setItem(LOCAL_KEY, JSON.stringify(all.slice(-300)));
  const ranked = bestPerName(all);
  return { rank: ranked.findIndex((r) => nameKey(r.name) === nameKey(entry.name)) + 1 };
}

// ---------------------------------------------------------------- phòng riêng
export const createRoom = (me) => call('/api/rooms/new', { method: 'POST', body: me });
export const getRoom = (code) => call(`/api/rooms/${code}?pid=${encodeURIComponent(playerId())}`);
export const joinRoom = (code, me) => call(`/api/rooms/${code}/join`, { method: 'POST', body: me });
export const startRoom = (code) => call(`/api/rooms/${code}/start`, { method: 'POST', body: { pid: playerId() } });
export const resetRoom = (code) => call(`/api/rooms/${code}/reset`, { method: 'POST', body: { pid: playerId() } });
export const leaveRoom = (code) =>
  call(`/api/rooms/${code}/leave`, { method: 'POST', body: { pid: playerId() }, keepalive: true }).catch(() => {});
export const sendProgress = (code, p) =>
  call(`/api/rooms/${code}/progress`, { method: 'POST', body: { pid: playerId(), ...p } }).catch(() => {});
