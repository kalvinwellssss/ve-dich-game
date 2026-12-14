// Phần dùng chung cho các API (Cloudflare Pages Functions).

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

export const fail = (error, status = 400) => json({ error }, status);

export function cleanName(v) {
  return String(v ?? '')
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 20);
}

export const nameKey = (n) => n.normalize('NFC').trim().toLocaleLowerCase('vi');

// Emoji đại diện: 1 ký tự emoji ngắn, không có chữ thường
export function cleanAvatar(v) {
  const s = String(v ?? '').slice(0, 8);
  return /^[\p{Extended_Pictographic}‍️]+$/u.test(s) ? s : '🙂';
}

export async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function ipHash(request, env) {
  const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('x-forwarded-for') || 'local';
  return sha256(`${ip}|${env.SALT || 've-dich'}`);
}

export async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

// Danh sách mã trò (phải khớp public/js/games/registry.js)
export const GAME_IDS = [
  'bang-so', 'giong-khac', 'xep-chong', 'phan-loai', 'den-xanh-do', 'mau-chu', 'dung-vung',
  'lat-the', 'nho-o-sang', 'nho-ten', 'da-thay-chua',
  'xoay-ong', 'noi-mau', 'sudoku', 'rot-nuoc', 'noi-emoji', 'xep-hinh', 'truot-o', 'tat-den',
  'can-bang', 'ghep-manh', 'mot-net', 'me-cung',
  'emoji-lac-loai', 'tim-danh-sach', 'ghep-bong', 'tim-khac-nhau',
];

// Giới hạn kiểm tra cơ bản: 1 ải nhanh nhất 3 giây, lâu nhất 5 phút 30
export const LEVEL_MIN_MS = 3000;
export const LEVEL_MAX_MS = 330000;
export const TOTAL_LEVELS = 5;
