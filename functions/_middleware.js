// Chạy trước trang chủ trên Cloudflare Pages: điền địa chỉ đầy đủ cho ảnh xem trước
// và đặt tiêu đề riêng cho link mời vào phòng. Các file khác đi thẳng (xem public/_routes.json).
import { personalize } from '../lib/meta.js';

export async function onRequest({ request, next }) {
  const res = await next();
  if (request.method !== 'GET' || res.status !== 200) return res;
  if (!(res.headers.get('content-type') || '').includes('text/html')) return res;
  const headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.delete('etag');
  return new Response(personalize(await res.text(), request.url), { status: 200, headers });
}
