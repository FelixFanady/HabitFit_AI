# HabitFit AI

Platform Multi-Agent System untuk personalisasi pola hidup sehat, nutrisi harian,
Food Vision AI, dan keamanan medis (SDG 3: Good Health and Well-Being).

Klien pengguna adalah **Progressive Web App** (React + Vite). Tidak membutuhkan Flutter atau Dart.

## Struktur Proyek

| Folder | Isi |
|---|---|
| `ai/` | Lapisan Multi-Agent System: `habitfit.py` (Central Coordinator), 5 subagent di `subagents/`, `gemini_client.py` (Gemini, primer), `openrouter_client.py` (fallback), `llm_gateway.py` (failover otomatis), `safety.py` (penjaga keamanan deterministik) |
| `backend/` | REST API FastAPI: deliberasi 5 agen, Food Vision AI, akun email + kata sandi (SQLite), rate limit, telemetri admin |
| `frontend/mobile/` | PWA React + Vite + Tailwind: alur onboarding, deliberasi agen, 5 tab utama, Food Vision. Daftar/Masuk dengan email + kata sandi, data kesehatan tersimpan di perangkat |
| `frontend/admin/` | Admin Console Next.js (halaman login + sesi cookie, proxy sisi server ke backend) |
| `supabase/` | **Opsional, tidak dipakai aplikasi saat ini.** Skema PostgreSQL + RLS (`001`), perbaikan keamanan (`002`), seed katalog menu |
| `Shiba/` | Aset ilustrasi maskot (belum dipakai di kode) |

## Cara kerja AI

1. **Medical AI** berjalan lebih dulu dan menghasilkan batas keamanan.
2. Empat agen lain (Nutrition, Fitness, Behavioral, Progress) berjalan paralel dalam batas itu.
3. **Coordinator** menyintesis satu rencana harian.
4. `ai/safety.py` memeriksa hasilnya secara deterministik, tanpa bergantung pada LLM: rentang
   kalori (min 1500 kkal pria, 1200 kkal wanita, maks 4500), rentang protein (0,8 sampai 2,2 g/kg),
   dan menu yang mengandung alergen pengguna dihapus. Setiap koreksi dicatat di
   `safety_adjustments` dan memicu status veto.
5. Hasil Food Vision AI juga diperiksa: bahan yang cocok dengan alergi memaksa status `veto`.

Tidak ada putaran saling-koreksi antar-agen. Koreksi bersifat satu arah dari Medical AI ke agen
lain, lalu Coordinator merekonsiliasi.

Bila server AI tidak terjangkau, izin AI dicabut, atau sesi belum masuk, aplikasi memakai
**simulasi lokal** berbasis aturan sederhana. Simulasi selalu diberi label dan alasannya.

## 1. Mengisi API Key (`.env`)

Salin `.env.example` menjadi `.env` di root proyek lalu isi:

```env
GEMINI_API_KEY=...
OPENROUTER_API_KEY=...
HABITFIT_ADMIN_SECRET=<nilai acak minimal 16 karakter>
# Opsional: telemetri pemanggilan AI ke Supabase (butuh service-role key). Boleh dikosongkan.
# SUPABASE_URL=...
# SUPABASE_SERVICE_ROLE_KEY=...
```

- Selama `HABITFIT_ADMIN_SECRET` masih nilai default atau kosong, endpoint admin **nonaktif**.
- **Akun sederhana:** `POST /api/v1/auth/register`, `/login`, `/logout`, `GET /auth/me`. Email dan
  hash kata sandi (scrypt + salt acak, bukan teks asli) disimpan di SQLite
  `data/habitfit.db` (ubah lewat `HABITFIT_DB_PATH`). Sesi memakai token acak berlaku 30 hari, yang
  tersimpan di server hanya hash SHA-256-nya. File `data/` tidak masuk git.
- Endpoint AI **wajib sesi login**, persetujuan data (`privacy.health_data_consent = true`),
  validasi input, dan rate limit per pengguna.
- Supabase hanya dipakai backend (opsional, di latar belakang) untuk mencatat telemetri
  pemanggilan AI tanpa data pengguna. Bila server Supabase mati, jawaban AI tidak terpengaruh.
  `SUPABASE_SERVICE_ROLE_KEY` tidak boleh dimasukkan ke frontend.

## 2. Setup Supabase (opsional)

Hanya perlu bila ingin telemetri tersimpan di database. Di **SQL Editor** jalankan
`supabase/migrations/001_initial_schema.sql`, lalu `002_security_hardening.sql`. Aplikasi pengguna
tidak membaca atau menulis tabel apa pun di Supabase.

## 3. Menjalankan Backend FastAPI

```powershell
cd D:\HabitFit_AI
py -3 -m pip install -r backend\requirements-dev.txt
py -3 -m uvicorn backend.main:app --reload --port 8000
```

Endpoint utama:

- `GET /health` dan `GET /api/v1/config/status`
- `POST /api/v1/ai/consult` (wajib `privacy.health_data_consent = true`)
- `POST /api/v1/ai/food-vision-base64` dan `POST /api/v1/ai/food-vision`
- `GET /api/v1/admin/overview` (header `X-Admin-Secret`)

Demo CLI lokal: `py -3 -m ai.run_demo --input .\ai\demo_input.json`

## 4. Menjalankan PWA

```powershell
cd D:\HabitFit_AI\frontend\mobile
copy .env.example .env.local
npm.cmd install
npm.cmd run dev
```

Buka `http://localhost:5173`. Panggilan `/api` diteruskan Vite ke backend (`http://127.0.0.1:8000`),
jadi tidak ada masalah CORS dan HP di jaringan yang sama bisa memakai alamat LAN laptop.
`VITE_BACKEND_URL` dikosongkan untuk mode ini. Isi dengan URL penuh hanya bila backend ada di
domain lain (produksi) dan tambahkan origin PWA ke `BACKEND_CORS_ORIGINS`.

Build produksi dan uji service worker:

```powershell
npm.cmd run build     # tsc + vite build + generate service worker (precache shell)
npm.cmd run preview   # http://localhost:4173
npm.cmd test          # vitest
```

### Catatan PWA

- Service worker **hanya aktif pada build** (`build` / `preview`), tidak pada `npm run dev`.
- Tombol install dan service worker butuh **HTTPS** (kecuali `localhost`). Mengetes di HP lewat
  `http://<IP-LAN>:5173` tidak akan memunculkan prompt install. Untuk uji di HP, pakai tunnel HTTPS
  (mis. `cloudflared tunnel --url http://localhost:4173`) atau deploy ke hosting HTTPS.
- Offline: shell aplikasi dan data lokal tetap bisa dibuka. Fitur AI selalu butuh koneksi.
- Pembaruan versi diterapkan otomatis pada pembukaan berikutnya.

### Data dan privasi

- Server hanya menyimpan email dan hash kata sandi. Data kesehatan (profil, makanan, berat,
  agenda) hanya disimpan di `localStorage` perangkat. Menghapus data situs di peramban, atau
  tombol **Hapus semua data** di tab Profil, menghapusnya.
- **Keluar** mempertahankan data di perangkat untuk pemilik akun yang sama. Akun lain yang masuk
  di perangkat itu memulai dari data kosong.
- Nama **tidak dikirim** ke layanan AI. Data kesehatan baru dikirim bila pengguna memberi izin,
  dan izin bisa dicabut di tab Profil.
- Data kesehatan tidak berpindah antar-perangkat. Akun yang sama di HP lain mulai dari kosong.
- "Hapus semua data" menghapus data di perangkat dan keluar, tetapi tidak menghapus akun di server.

## 5. Menjalankan Admin Dashboard

```powershell
cd D:\HabitFit_AI\frontend\admin
copy .env.example .env.local   # isi ADMIN_SECRET sama dengan HABITFIT_ADMIN_SECRET di .env root
npm install
npm run dev
```

Buka `http://localhost:3000`. Anda diarahkan ke halaman **/login**: masukkan kata sandi yang sama
dengan `ADMIN_SECRET`. Sesi disimpan di cookie HttpOnly bertanda tangan (berlaku 8 jam, tombol
Keluar di header), dan login dibatasi 5 percobaan per menit. Mengganti `ADMIN_SECRET` otomatis
mencabut semua sesi. Secret hanya dipakai di sisi server Next.js (`/api/overview`, `/api/consult`).

## 6. Pengujian

```powershell
py -3 -m pytest backend\tests -q                 # backend, hermetik (tanpa API key/jaringan)
cd frontend\mobile; npm.cmd test                 # frontend (vitest)
```

CI (`.github/workflows/ci.yml`) menjalankan ketiganya pada setiap push dan pull request.

## Keterbatasan yang diketahui

- Rate limit disimpan di memori per proses. Untuk beberapa instance backend
  gunakan penyimpanan bersama (mis. Redis).
- Rate limit membaca alamat klien langsung. Bila backend ada di balik reverse proxy, atur header
  forwarded di proxy/uvicorn agar tidak semua pengguna terhitung satu IP.
- Katalog menu rekomendasi masih di kode frontend (`src/lib/health.ts`) dan sama dengan `seed.sql`.
- Penyedia AI tier gratis dapat mencatat prompt. Pertimbangkan tier berbayar sebelum dipakai
  pengguna nyata (UU PDP menggolongkan data kesehatan sebagai data pribadi spesifik).
