# 🚀 Server Teman — Kita Berdua (Cari Pengguna)

Server kecil untuk fitur **🔍 Cari Pengguna** di situs Kita Berdua.
**Nol dependensi** — cukup Node.js 18+. Data disimpan di file `data.json`.

> Situs kamu tetap jalan normal TANPA server ini. Server hanya dipakai untuk
> mendaftar & mencari sesama pengguna.

---

## 1) Jalankan di komputer sendiri (uji coba)

```bash
cd server
node index.js
```

Server hidup di `http://localhost:8787`. Uji cepat:

```bash
curl http://localhost:8787/api/health
# → {"ok":true,"app":"kita-berdua","users":0}
```

Lalu di situs kamu: tab **Templates/Explore** → kartu **🔍 Cari Pengguna** →
isi kolom 🌐 dengan `http://localhost:8787` → **Simpan** → **Daftar**.

---

## 2) Deploy gratis (disarankan: Render)

Agar bisa dipakai dari HP di mana saja, server harus online:

1. Buat akun gratis di [render.com](https://render.com) (atau railway.app / fly.io)
2. Buat **repo GitHub baru** yang berisi folder `server/`
   (`git init` → `git add .` → `git commit -m "server"` → push ke GitHub)
3. Di Render: **New → Web Service** → pilih repo itu
   - **Build Command:** *(kosongkan)*
   - **Start Command:** `node index.js`
   - **Instance Type:** Free
4. Deploy → salin alamat yang diberikan, misal `https://kita-berdua-server.onrender.com`
5. Di situs kamu: kolom 🌐 di kartu **🔍 Cari Pengguna** → tempel alamat itu → **Simpan** → **Daftar**

### Catatan penting
- **Disk gratis Render bersifat sementara** — data pengguna bisa hilang saat
  redeploy. Untuk simpanan awet, tambahkan disk (persistent disk) atau pakai
  database kecil (Bola/Neon). Untuk pemakaian personal, `data.json` biasanya cukup.
- Ini server demo/kanal: token disimpan polos di `data.json` — jangan pakai untuk
  data sensitif. Fitur direktori memang bersifat **publik**.
- Boleh diedit bebas — tidak ada lisensi khusus (MIT).

---

## 3) Daftar endpoint

| Method | Path | Fungsi |
|---|---|---|
| GET | `/api/health` | Cek server hidup |
| GET | `/api/search?q=` | Cari pengguna (nama/username), maks20 |
| GET | `/api/user/<username>` | Profil publik satu pengguna |
| GET | `/api/me?token=` | Profil sendiri |
| POST | `/api/register` | Daftar/perbarui `{username,name,bio,token?}` → `{ok,token}` |

Semua endpoint mengirim header CORS `*` sehingga situs Netlify kamu boleh memanggilnya.

---

## 4) Uji dari browser (tanpa situs)

Buka `https://alamat-server.onrender.com/api/health` — jika muncul
`{"ok":true,...}` berarti server siap dipakai fitur Cari Pengguna.
