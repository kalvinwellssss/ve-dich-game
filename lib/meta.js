// Sửa thẻ meta của trang chủ cho từng link trước khi gửi đi:
// - Messenger, Zalo, iMessage cần ảnh xem trước có địa chỉ đầy đủ (https://ten-mien/og.png),
//   nên lấy tên miền từ chính link được mở, đổi tên miền sau này không phải sửa gì.
// - Link mời vào phòng (?phong=MÃ) hiện tiêu đề riêng có mã phòng.
const ROOM_CODE = /^[A-Z0-9]{4}$/;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function setMeta(html, attr, key, value) {
  const re = new RegExp(`(<meta ${attr}="${key}" content=")[^"]*(")`);
  return html.replace(re, (_, a, b) => a + esc(value) + b);
}

export function roomCode(url) {
  const code = (url.searchParams.get('phong') || '').trim().toUpperCase();
  return ROOM_CODE.test(code) ? code : null;
}

export function personalize(html, href) {
  const url = new URL(href);
  const origin = url.origin;
  const code = roomCode(url);
  let out = html;
  out = setMeta(out, 'property', 'og:image', `${origin}/og.png`);
  out = setMeta(out, 'name', 'twitter:image', `${origin}/og.png`);
  out = setMeta(out, 'property', 'og:url', code ? `${origin}/?phong=${code}` : `${origin}/`);
  if (code) {
    const title = `Vào phòng ${code} chơi cùng mình`;
    const desc = 'Bấm vào là vào phòng luôn. 5 ải khó dần, xem ai về đích trước.';
    out = out.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
    out = setMeta(out, 'property', 'og:title', title);
    out = setMeta(out, 'name', 'twitter:title', title);
    out = setMeta(out, 'name', 'description', desc);
    out = setMeta(out, 'property', 'og:description', desc);
    out = setMeta(out, 'name', 'twitter:description', desc);
  }
  return out;
}
