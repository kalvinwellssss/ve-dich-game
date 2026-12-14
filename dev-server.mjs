// Chạy thử trên máy: node dev-server.mjs  (cần Node 22.5 trở lên)
// - Phục vụ thư mục public/
// - Chạy đúng code API trong functions/ với 1 cơ sở dữ liệu SQLite giả lập D1 (.dev/ve-dich.sqlite)
// Mở http://localhost:8787 . Điện thoại/tablet cùng Wi-Fi mở địa chỉ "Mạng LAN" in ra bên dưới.
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { personalize } from './lib/meta.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, 'public');
const PORT = Number(process.env.PORT) || 8787;

await mkdir(path.join(ROOT, '.dev'), { recursive: true });
const sqlite = new DatabaseSync(path.join(ROOT, '.dev', 've-dich.sqlite'));
sqlite.exec(readFileSync(path.join(ROOT, 'schema.sql'), 'utf8'));

// Giả lập API của Cloudflare D1 trên SQLite
const toPlain = (row) => (row ? { ...row } : row);
class Stmt {
  constructor(sql, args = []) {
    this.sql = sql;
    this.args = args;
  }
  bind(...args) {
    return new Stmt(this.sql, args);
  }
  async all() {
    return { results: sqlite.prepare(this.sql).all(...this.args).map(toPlain), success: true, meta: {} };
  }
  async first(col) {
    const row = toPlain(sqlite.prepare(this.sql).get(...this.args));
    if (!row) return null;
    return col ? row[col] : row;
  }
  async run() {
    const r = sqlite.prepare(this.sql).run(...this.args);
    return { success: true, meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } };
  }
}
const env = { DB: { prepare: (sql) => new Stmt(sql) }, SALT: 'dev' };

const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const routes = [
  { re: /^\/api\/scores\/?$/, mod: () => load('functions/api/scores.js'), params: () => ({}) },
  {
    re: /^\/api\/rooms\/(.+)$/,
    mod: () => load('functions/api/rooms/[[path]].js'),
    params: (m) => ({ path: m[1].split('/').filter(Boolean) }),
  },
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

async function handleApi(req, res, route, m) {
  const mod = await route.mod();
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const url = `http://${req.headers.host}${req.url}`;
  const request = new Request(url, {
    method: req.method,
    headers: { ...req.headers, 'cf-connecting-ip': req.socket.remoteAddress || 'local' },
    body: ['GET', 'HEAD'].includes(req.method) ? undefined : body,
  });
  const fn =
    mod[`onRequest${req.method[0]}${req.method.slice(1).toLowerCase()}`] || mod.onRequest || null;
  const response = fn
    ? await fn({ request, env, params: route.params(m) })
    : new Response(JSON.stringify({ error: 'Sai phương thức' }), { status: 405, headers: { 'content-type': 'application/json' } });
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}

const server = http.createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    for (const route of routes) {
      const m = pathname.match(route.re);
      if (m) return await handleApi(req, res, route, m);
    }
    let file = path.join(PUBLIC, pathname);
    if (!file.startsWith(PUBLIC)) {
      res.writeHead(403).end();
      return;
    }
    if (pathname.endsWith('/')) file = path.join(file, 'index.html');
    const data = await readFile(file).catch(() => null);
    if (!data) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Không có file này');
      return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    // giống functions/_middleware.js trên Cloudflare: điền thẻ xem trước link cho trang chủ
    if (file.endsWith('index.html')) return res.end(personalize(data.toString('utf8'), `http://${req.headers.host}${req.url}`));
    res.end(data);
  } catch (e) {
    console.error(e);
    res.writeHead(500, { 'content-type': 'application/json' }).end(JSON.stringify({ error: String(e.message || e) }));
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Về Đích đang chạy: http://localhost:${PORT}`);
  for (const list of Object.values(networkInterfaces()))
    for (const n of list || []) if (n.family === 'IPv4' && !n.internal) console.log(`Mạng LAN:          http://${n.address}:${PORT}`);
});
