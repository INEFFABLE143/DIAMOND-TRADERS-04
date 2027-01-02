const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { Pool } = require('pg');
const orders = require('./orders');
const { DATABASE_URL, ADMIN_PASSWORD, PORT = 3000 } = process.env;
if (!DATABASE_URL || !ADMIN_PASSWORD) { console.error('Set DATABASE_URL and ADMIN_PASSWORD.'); process.exit(1); }
const db = new Pool({ connectionString: DATABASE_URL });
db.on('error', e => console.error(e.message)); // Neon closes idle connections

// Only these files are public. Never serve the whole folder.
const PUBLIC = ['index.html', 'admin.html', 'track.html', 'orders.html', 'shop.css', 'shop.js', 'admin.css', 'qr.png', 'common.js', 'sw.js', 'manifest.json', 'icon-192.png', 'icon-512.png', 'logo.png', 'favicon.ico', 'browserconfig.xml'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.xml': 'application/xml' };

async function setup() {
  await db.query('CREATE TABLE IF NOT EXISTS catalog (id int PRIMARY KEY, version int NOT NULL, products jsonb NOT NULL)');
  await db.query('CREATE TABLE IF NOT EXISTS images (name text PRIMARY KEY, bytes bytea NOT NULL)');
  await db.query('INSERT INTO catalog VALUES (1, 1, $1) ON CONFLICT (id) DO NOTHING', [fs.readFileSync(path.join(__dirname, 'products.json'), 'utf8')]);
}
const send = (res, code, body, type = 'application/json', extra = {}) => { res.writeHead(code, { 'Content-Type': type, ...extra }); res.end(body); };
const body = (req, max) => new Promise((ok, no) => {
  const parts = []; let n = 0;
  req.on('data', c => { n += c.length; if (n > max) { no(new Error('Too large')); req.destroy(); } else parts.push(c); });
  req.on('end', () => ok(Buffer.concat(parts))); req.on('error', no);
});
const hash = s => crypto.createHash('sha256').update(String(s)).digest();
const allowed = req => crypto.timingSafeEqual(hash(req.headers['x-password']), hash(ADMIN_PASSWORD));

const fails = new Map(); // wrong password tries per visitor
async function handle(req, res) {
  const url = req.url.split('?')[0], file = url === '/' ? 'index.html' : url.slice(1);
  if (url.startsWith('/api/') && await orders.handle(req, res, url, body, allowed)) return;
  if (req.method === 'GET' || req.method === 'HEAD') {
    if (file === 'products.json') {
      const { rows: [r] } = await db.query('SELECT version, products FROM catalog WHERE id = 1');
      return send(res, 200, JSON.stringify(r.products), 'application/json', { 'X-Version': r.version, 'Cache-Control': 'no-store' });
    }
    if (file === 'seed-products.json') {
      return send(res, 200, fs.readFileSync(path.join(__dirname, 'products.json')), 'application/json', { 'Cache-Control': 'no-store' });
    }
    const img = /^images\/([\w-]+\.(?:jpg|jpeg|png|webp))$/.exec(file);
    if (img) {
      const { rows: [r] } = await db.query('SELECT bytes FROM images WHERE name = $1', [img[1]]);
      const disk = path.join(__dirname, 'images', img[1]);
      const data = r ? r.bytes : fs.existsSync(disk) ? fs.readFileSync(disk) : null;
      return data ? send(res, 200, data, TYPES[path.extname(img[1])] || 'image/jpeg', { 'Cache-Control': 'public, max-age=31536000, immutable' }) : send(res, 404, '');
    }
    return (PUBLIC.includes(file) || /^(icons|logos|ios|ios\/splash)\/[\w-]+\.(png|svg)$/.test(file)) && fs.existsSync(path.join(__dirname, file)) ? send(res, 200, fs.readFileSync(path.join(__dirname, file)), TYPES[path.extname(file)]) : send(res, 404, 'Not found', 'text/plain');
  }
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').pop().trim();
  const recent = (fails.get(ip) || []).filter(t => Date.now() - t < 9e5);
  if (recent.length >= 8) return send(res, 429, '{}');
  if (!allowed(req)) { fails.set(ip, [...recent, Date.now()]); return send(res, 401, '{}'); }
  if (req.method === 'POST' && url === '/api/image') {
    const bytes = await body(req, 1e6);
    const name = crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 20) + '.jpg';
    await db.query('INSERT INTO images VALUES ($1, $2) ON CONFLICT (name) DO NOTHING', [name, bytes]);
    return send(res, 200, JSON.stringify({ path: 'images/' + name }));
  }
  if (req.method === 'PUT' && url === '/api/products') {
    const { version, products } = JSON.parse(await body(req, 3e6));
    if (!Array.isArray(products) || !products.length || !products.every(p => p && p.n && p.b && p.t)) return send(res, 400, '{}');
    // The version check stops an old phone copy from overwriting newer changes.
    const { rows: [r] } = await db.query('UPDATE catalog SET products = $1, version = version + 1 WHERE id = 1 AND version = $2 RETURNING version', [JSON.stringify(products), version]);
    return r ? send(res, 200, JSON.stringify(r)) : send(res, 409, '{}');
  }
  send(res, 404, '{}');
}

setup().then(() => orders.setup(db)).then(() => http.createServer((req, res) => handle(req, res).catch(e => {
  console.error(e.message); if (!res.headersSent) send(res, 500, '{}');
})).listen(PORT, () => console.log('Running on port ' + PORT))).catch(e => { console.error('Database error:', e.message); process.exit(1); });
