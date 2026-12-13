# HabitFit AI

Platform Multi-Agent System untuk personalisasi pola hidup sehat, nutrisi harian,
Food Vision AI, dan keamanan medis (SDG 3: Good Health and Well-Being).

Klien pengguna adalah **Progressive Web App** (React + Vite). Tidak membutuhkan Flutter atau Dart.

## Struktur Proyek

| Folder | Isi |
|---|---|
| `ai/` | Lapisan Multi-Agent System: `habitfit.py` (Central Coordinator), 5 subagent di `subagents/`, `gemini_client.py` (Gemini, primer), `openrouter_client.py` (fallback), `llm_gateway.py` (failover otomatis), `safety.py` (penjaga keamanan deterministik) |
| `backend/` | REST API FastAPI: deliberasi 5 agen, Food Vision AI, autentikasi JWT Supabase, rate limit, telemetri admin |
| `frontend/mobile/` | PWA React + Vite + Tailwind: alur onboarding, deliberasi agen, 5 tab utama, Food Vision, sinkronisasi Supabase |
| `frontend/admin/` | Admin Console Next.js (dilindungi Basic Auth, proxy sisi server ke backend) |
| `supabase/` | Skema PostgreSQL + RLS (`001`), perbaikan keamanan (`002`), seed katalog menu |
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
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
HABITFIT_ADMIN_SECRET=<nilai acak minimal 16 karakter>
```

- Selama `HABITFIT_ADMIN_SECRET` masih nilai default atau kosong, endpoint admin **nonaktif**.
- Begitu Supabase terhubung, endpoint AI **mewajibkan login** (JWT Supabase). Tanpa Supabase
  (mode lokal) endpoint tetap terbuka tetapi dibatasi rate limit.
- `SUPABASE_SERVICE_ROLE_KEY` hanya untuk backend. Jangan pernah dimasukkan ke frontend.

## 2. Setup Supabase

Di **SQL Editor**, jalankan berurutan:

1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_security_hardening.sql` (role tidak bisa diubah pengguna, bucket foto
   privat dan dibatasi per folder pemilik, policy RLS dengan `WITH CHECK`, indeks)
3. `supabase/seed.sql` (katalog menu)

Bila Supabase memakai konfirmasi email, pengguna harus mengonfirmasi email sebelum bisa masuk.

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

- Data disimpan di `localStorage` perangkat dan, bila sudah masuk, disinkronkan ke Supabase
  (profil, catatan makan, berat badan, agenda). Aplikasi bersifat local-first.
- Nama dan email **tidak dikirim** ke layanan AI. Data kesehatan baru dikirim bila pengguna
  memberi izin, dan izin bisa dicabut di tab Profil.
- **Hapus semua data** menghapus data lokal dan baris milik pengguna di server, lalu keluar.
  Akun Supabase Auth itu sendiri tidak dihapus oleh tombol ini.

## 5. Menjalankan Admin Dashboard

```powershell
cd D:\HabitFit_AI\frontend\admin
copy .env.example .env.local   # isi ADMIN_SECRET sama dengan HABITFIT_ADMIN_SECRET di .env root
npm install
npm run dev
```

Buka `http://localhost:3000`. Browser meminta login Basic Auth: username bebas, password =
`ADMIN_SECRET`. Secret hanya dipakai di sisi server Next.js (`/api/overview`, `/api/consult`).

## 6. Pengujian

```powershell
py -3 -m pytest backend\tests -q                 # backend, hermetik (tanpa API key/jaringan)
cd frontend\mobile; npm.cmd test                 # frontend (vitest)
```

CI (`.github/workflows/ci.yml`) menjalankan ketiganya pada setiap push dan pull request.

## Keterbatasan yang diketahui

- Rate limit dan cache token disimpan di memori per proses. Untuk beberapa instance backend
  gunakan penyimpanan bersama (mis. Redis).
- Rate limit membaca alamat klien langsung. Bila backend ada di balik reverse proxy, atur header
  forwarded di proxy/uvicorn agar tidak semua pengguna terhitung satu IP.
- Katalog menu rekomendasi masih di kode frontend (`src/lib/health.ts`) dan sama dengan `seed.sql`.
- Penyedia AI tier gratis dapat mencatat prompt. Pertimbangkan tier berbayar sebelum dipakai
  pengguna nyata (UU PDP menggolongkan data kesehatan sebagai data pribadi spesifik).
