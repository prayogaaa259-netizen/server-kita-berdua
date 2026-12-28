/* ============================================================
   KITA BERDUA — Server Teman (fitur "Cari Pengguna")
   Nol dependensi — cukup Node.js18+. Jalankan: node index.js
   ============================================================ */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 8787;
const DATA = path.join(__dirname, 'data.json');

let db = { users: [] };
try { if (fs.existsSync(DATA)) db = JSON.parse(fs.readFileSync(DATA, 'utf8')); } catch (e) {}
if (!Array.isArray(db.users)) db.users = [];
function saveDb() { try { fs.writeFileSync(DATA, JSON.stringify(db, null, 2)); } catch (e) {} }

function pub(u) {
  return { username: u.username, name: u.name, bio: u.bio || '', avatar: u.avatar || '', created: u.created };
}
function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
}
function json(res, code, obj) {
  cors(res);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}
function readBody(req, cb) {
  let b = '';
  req.on('data', c => { b += c; if (b.length > 300 * 1024) req.destroy(); });
  req.on('end', () => { try { cb(null, JSON.parse(b || '{}')); } catch (e) { cb(e); } });
}

const server = http.createServer((req, res) => {
  let u;
  try { u = new URL(req.url, 'http://x'); } catch (e) { return json(res, 400, { ok: false, error: 'URL salah' }); }

  if (req.method === 'OPTIONS') { cors(res); res.writeHead(204); res.end(); return; }

  /* uji kesehatan server */
  if (u.pathname === '/api/health') {
    return json(res, 200, { ok: true, app: 'kita-berdua', users: db.users.length });
  }

  /* cari pengguna: /api/search?q=budi */
  if (u.pathname === '/api/search' && req.method === 'GET') {
    const q = (u.searchParams.get('q') || '').trim().toLowerCase();
    if (!q) return json(res, 200, { ok: true, users: [] });
    const list = db.users
      .filter(x => x.username.includes(q) || String(x.name || '').toLowerCase().includes(q))
      .slice(0, 20).map(pub);
    return json(res, 200, { ok: true, users: list });
  }

  /* profil publik: /api/user/<username> */
  if (u.pathname.startsWith('/api/user/') && req.method === 'GET') {
    const un = decodeURIComponent(u.pathname.slice('/api/user/'.length)).toLowerCase();
    const x = db.users.find(y => y.username === un);
    if (!x) return json(res, 404, { ok: false, error: 'Pengguna tidak ditemukan' });
    return json(res, 200, { ok: true, profile: pub(x) });
  }

  /* profil sendiri (pakai token): /api/me?token=... */
  if (u.pathname === '/api/me' && req.method === 'GET') {
    const token = u.searchParams.get('token') || '';
    const me = db.users.find(x => x.token === token);
    if (!me) return json(res, 401, { ok: false, error: 'Token tidak dikenal' });
    return json(res, 200, { ok: true, profile: pub(me) });
  }

  /* daftar / perbarui: POST /api/register {username,name,bio,token?} */
  if (u.pathname === '/api/register' && req.method === 'POST') {
    return readBody(req, (e, b) => {
      if (e) return json(res, 400, { ok: false, error: 'JSON tidak valid' });
      const username = String(b.username || '').toLowerCase().trim();
      if (!/^[a-z0-9_]{3,20}$/.test(username)) return json(res, 400, { ok: false, error: 'Username: huruf kecil, angka & _ (3–20)' });
      const name = String(b.name || '').trim().slice(0, 40);
      if (name.length < 2) return json(res, 400, { ok: false, error: 'Nama minimal 2 karakter' });
      const bio = String(b.bio || '').slice(0, 140);
      const avatar = String(b.avatar || '').slice(0, 200000);

      const existing = db.users.find(x => x.username === username);
      if (existing) {
        if (!b.token || existing.token !== b.token) {
          return json(res, 403, { ok: false, error: 'Username sudah dipakai pengguna lain' });
        }
        existing.name = name; existing.bio = bio;
        if (avatar) existing.avatar = avatar;
        saveDb();
        return json(res, 200, { ok: true, token: existing.token, profile: pub(existing) });
      }
      const token = crypto.randomBytes(18).toString('hex');
      const rec = { username, name, bio, avatar, token, created: Date.now() };
      db.users.push(rec);
      saveDb();
      return json(res, 200, { ok: true, token, profile: pub(rec) });
    });
  }

  json(res, 404, { ok: false, error: 'Endpoint tidak ditemukan' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('🚀 Server Kita Berdua berjalan → http://0.0.0.0:' + PORT);
  console.log('   Uji: curl http://localhost:' + PORT + '/api/health');
});
