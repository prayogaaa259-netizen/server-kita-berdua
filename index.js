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
if (!Array.isArray(db.works)) db.works = [];
if (!Array.isArray(db.tpls)) db.tpls = [];
const uid = () => crypto.randomBytes(8).toString('hex');
const byTok = t => db.users.find(x => x.token === t);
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
      .filter(x => !x.hidden && (x.username.includes(q) || String(x.name || '').toLowerCase().includes(q)))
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
        existing.hidden = b.hidden ? 1 : 0;
        saveDb();
        return json(res, 200, { ok: true, token: existing.token, profile: pub(existing) });
      }
      const token = crypto.randomBytes(18).toString('hex');
      const rec = { username, name, bio, avatar, hidden: b.hidden ? 1 : 0, token, created: Date.now() };
      db.users.push(rec);
      saveDb();
      return json(res, 200, { ok: true, token, profile: pub(rec) });
    });
  }

  /* ============ KOMUNITAS (Tahap6) ============ */

  /* karya komunitas: daftar */
  if (u.pathname === '/api/works' && req.method === 'GET') {
    return json(res, 200, { ok: true, works: db.works.slice(-25).reverse() });
  }
  /* karya komunitas: bagikan */
  if (u.pathname === '/api/works' && req.method === 'POST') {
    return readBody(req, (e, b) => {
      if (e) return json(res, 400, { ok: false, error: 'JSON tidak valid' });
      const me = byTok(b.token);
      if (!me) return json(res, 401, { ok: false, error: 'Token tidak dikenal' });
      const title = String(b.title || '').trim().slice(0, 60);
      if (title.length < 2) return json(res, 400, { ok: false, error: 'Judul minimal 2 karakter' });
      const rec = { id: uid(), author: { username: me.username, name: me.name }, title,
        emoji: String(b.emoji || '🎨').slice(0, 8), note: String(b.note || '').slice(0, 140),
        likes: 0, comments: [], ts: Date.now() };
      db.works.push(rec);
      if (db.works.length > 60) db.works.splice(0, db.works.length - 60);
      saveDb();
      return json(res, 200, { ok: true, id: rec.id });
    });
  }
  /* suka karya */
  if (u.pathname === '/api/work/like' && req.method === 'POST') {
    return readBody(req, (e, b) => {
      if (e) return json(res, 400, { ok: false, error: 'JSON tidak valid' });
      const w = db.works.find(x => x.id === b.id);
      if (!w) return json(res, 404, { ok: false, error: 'Karya tidak ditemukan' });
      w.likes = Math.min(9999, (w.likes || 0) + 1);
      saveDb();
      return json(res, 200, { ok: true, likes: w.likes });
    });
  }
  /* komentar karya */
  if (u.pathname === '/api/work/comment' && req.method === 'POST') {
    return readBody(req, (e, b) => {
      if (e) return json(res, 400, { ok: false, error: 'JSON tidak valid' });
      const w = db.works.find(x => x.id === b.id);
      if (!w) return json(res, 404, { ok: false, error: 'Karya tidak ditemukan' });
      const text = String(b.text || '').trim().slice(0, 200);
      if (!text) return json(res, 400, { ok: false, error: 'Komentar kosong' });
      w.comments = w.comments || [];
      w.comments.push({ name: String(b.name || 'Tamu').trim().slice(0, 30) || 'Tamu', text, ts: Date.now() });
      if (w.comments.length > 20) w.comments.splice(0, w.comments.length - 20);
      saveDb();
      return json(res, 200, { ok: true, comments: w.comments });
    });
  }
  /* hapus karya (hanya penulis) */
  if (u.pathname === '/api/work/del' && req.method === 'POST') {
    return readBody(req, (e, b) => {
      if (e) return json(res, 400, { ok: false, error: 'JSON tidak valid' });
      const me = byTok(b.token);
      if (!me) return json(res, 401, { ok: false, error: 'Token tidak dikenal' });
      const i = db.works.findIndex(x => x.id === b.id);
      if (i < 0) return json(res, 404, { ok: false, error: 'Karya tidak ditemukan' });
      if (db.works[i].author.username !== me.username) return json(res, 403, { ok: false, error: 'Bukan karya kamu' });
      db.works.splice(i, 1); saveDb();
      return json(res, 200, { ok: true });
    });
  }
  /* template komunitas: daftar */
  if (u.pathname === '/api/tpl' && req.method === 'GET') {
    return json(res, 200, { ok: true, tpls: db.tpls.slice(-15).reverse() });
  }
  /* template komunitas: bagikan */
  if (u.pathname === '/api/tpl' && req.method === 'POST') {
    return readBody(req, (e, b) => {
      if (e) return json(res, 400, { ok: false, error: 'JSON tidak valid' });
      const me = byTok(b.token);
      if (!me) return json(res, 401, { ok: false, error: 'Token tidak dikenal' });
      if (!b.tpl || typeof b.tpl !== 'object') return json(res, 400, { ok: false, error: 'Template tidak valid' });
      let size = 0; try { size = JSON.stringify(b.tpl).length; } catch (er) { size = 9999999; }
      if (size > 100000) return json(res, 400, { ok: false, error: 'Template terlalu besar (maks 100 KB)' });
      const rec = { id: uid(), author: { username: me.username, name: me.name },
        name: String(b.tpl.name || 'Template').trim().slice(0, 60), tpl: b.tpl, ts: Date.now() };
      db.tpls.push(rec);
      if (db.tpls.length > 15) db.tpls.splice(0, db.tpls.length - 15);
      saveDb();
      return json(res, 200, { ok: true, id: rec.id });
    });
  }
  /* hapus template (hanya penulis) */
  if (u.pathname === '/api/tpl/del' && req.method === 'POST') {
    return readBody(req, (e, b) => {
      if (e) return json(res, 400, { ok: false, error: 'JSON tidak valid' });
      const me = byTok(b.token);
      if (!me) return json(res, 401, { ok: false, error: 'Token tidak dikenal' });
      const i = db.tpls.findIndex(x => x.id === b.id);
      if (i < 0) return json(res, 404, { ok: false, error: 'Template tidak ditemukan' });
      if (db.tpls[i].author.username !== me.username) return json(res, 403, { ok: false, error: 'Bukan template kamu' });
      db.tpls.splice(i, 1); saveDb();
      return json(res, 200, { ok: true });
    });
  }
  /* teman: tambah */
  if (u.pathname === '/api/friend' && req.method === 'POST') {
    return readBody(req, (e, b) => {
      if (e) return json(res, 400, { ok: false, error: 'JSON tidak valid' });
      const me = byTok(b.token);
      if (!me) return json(res, 401, { ok: false, error: 'Token tidak dikenal' });
      const un = String(b.username || '').toLowerCase().trim();
      const target = db.users.find(x => x.username === un);
      if (!target) return json(res, 404, { ok: false, error: 'Pengguna tidak ditemukan' });
      if (target.username === me.username) return json(res, 400, { ok: false, error: 'Tidak bisa berteman dengan diri sendiri' });
      me.friends = me.friends || [];
      if (me.friends.indexOf(un) < 0) {
        me.friends.push(un);
        if (me.friends.length > 50) me.friends.splice(0, me.friends.length - 50);
        saveDb();
      }
      return json(res, 200, { ok: true, friends: me.friends });
    });
  }
  /* teman: hapus */
  if (u.pathname === '/api/friend/remove' && req.method === 'POST') {
    return readBody(req, (e, b) => {
      if (e) return json(res, 400, { ok: false, error: 'JSON tidak valid' });
      const me = byTok(b.token);
      if (!me) return json(res, 401, { ok: false, error: 'Token tidak dikenal' });
      const un = String(b.username || '').toLowerCase().trim();
      me.friends = me.friends || [];
      const i = me.friends.indexOf(un);
      if (i >= 0) { me.friends.splice(i, 1); saveDb(); }
      return json(res, 200, { ok: true, friends: me.friends });
    });
  }
  /* teman: daftar */
  if (u.pathname === '/api/friends' && req.method === 'GET') {
    const me = byTok(u.searchParams.get('token') || '');
    if (!me) return json(res, 401, { ok: false, error: 'Token tidak dikenal' });
    const list = (me.friends || []).map(f => {
      const x = db.users.find(y => y.username === f);
      return x ? pub(x) : { username: f, name: f, bio: '', avatar: '' };
    });
    return json(res, 200, { ok: true, friends: list });
  }
  /* buku tamu: baca */
  if (u.pathname === '/api/guestbook' && req.method === 'GET') {
    const un = (u.searchParams.get('u') || '').toLowerCase().trim();
    const target = db.users.find(x => x.username === un);
    if (!target) return json(res, 404, { ok: false, error: 'Pengguna tidak ditemukan' });
    return json(res, 200, { ok: true, list: (target.guestbook || []).slice(-30) });
  }
  /* buku tamu: tulis */
  if (u.pathname === '/api/guestbook' && req.method === 'POST') {
    return readBody(req, (e, b) => {
      if (e) return json(res, 400, { ok: false, error: 'JSON tidak valid' });
      const un = String(b.u || '').toLowerCase().trim();
      const target = db.users.find(x => x.username === un);
      if (!target) return json(res, 404, { ok: false, error: 'Pengguna tidak ditemukan' });
      const message = String(b.message || '').trim().slice(0, 200);
      if (!message) return json(res, 400, { ok: false, error: 'Pesan kosong' });
      target.guestbook = target.guestbook || [];
      target.guestbook.push({ name: String(b.name || 'Tamu').trim().slice(0, 30) || 'Tamu', message, ts: Date.now() });
      if (target.guestbook.length > 50) target.guestbook.splice(0, target.guestbook.length - 50);
      saveDb();
      return json(res, 200, { ok: true, list: target.guestbook.slice(-30) });
    });
  }

  json(res, 404, { ok: false, error: 'Endpoint tidak ditemukan' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('🚀 Server Kita Berdua berjalan → http://0.0.0.0:' + PORT);
  console.log('   Uji: curl http://localhost:' + PORT + '/api/health');
});
