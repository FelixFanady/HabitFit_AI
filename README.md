# HabitFit AI

Platform Multi-Agent System untuk personalisasi pola hidup sehat, nutrisi harian,
Food Vision AI, dan keamanan medis (SDG 3: Good Health and Well-Being).

## Struktur Proyek

- `ai/`: Lapisan kecerdasan Multi-Agent System dan Failover Gateway:
  - `habitfit.py`: `HabitFitCoordinator` (Central Coordinator Agent + Food Vision AI).
  - `gemini_client.py`: Client **Google AI Studio / Gemini API** (Primary LLM & Vision).
  - `openrouter_client.py`: Client **OpenRouter API** (Fallback/Failover Gateway).
  - `llm_gateway.py`: Orkestrator otomatis Gemini → OpenRouter failover.
  - `subagents/`: `medical_ai.py`, `nutrition_ai.py`, `fitness_ai.py`, `behavioral_ai.py`, `progress_ai.py`.
- `backend/`: REST API **FastAPI** (`backend/main.py`) untuk deliberasi 5 agen, Food Vision AI, integrasi Supabase, dan telemetri Admin.
- `supabase/`: Skema PostgreSQL, Row Level Security (RLS), Storage bucket `food-photos`, dan data seed (`supabase/migrations/001_initial_schema.sql`, `supabase/seed.sql`).
- `frontend/mobile/`: Aplikasi **Flutter** (12 layar sesuai desain di `stitch_sehatai_health_app_ui` + Food Vision AI + Supabase Auth/DB/Storage).
- `frontend/admin/`: **Next.js** Admin Console untuk memantau deliberasi agen, Medical AI veto, dan rasio failover Gemini vs OpenRouter.

## 1. Mengisi API Key (`.env`)

Salin `.env.example` menjadi `.env` di root proyek (`D:\HabitFit_AI\.env`), lalu isi:

```env
GEMINI_API_KEY=...
OPENROUTER_API_KEY=...
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```

> Catatan: Seluruh aplikasi tetap dapat dijalankan dalam mode pratinjau/simulasi lokal sebelum API key diisi.

## 2. Setup Supabase

1. Buka project Supabase → **SQL Editor**.
2. Jalankan `supabase/migrations/001_initial_schema.sql`.
3. Jalankan `supabase/seed.sql` untuk mengisi katalog menu Indonesia yang difilter oleh Medical AI.

## 3. Menjalankan Backend FastAPI

```powershell
cd D:\HabitFit_AI
python -m uvicorn backend.main:app --reload --port 8000
```

Endpoint utama:
- `GET /health` & `GET /api/v1/config/status`
- `POST /api/v1/ai/consult`
- `POST /api/v1/ai/food-vision` & `POST /api/v1/ai/food-vision-base64`
- `GET /api/v1/admin/overview`

Demo CLI lokal tetap didukung:

```powershell
python -m ai.run_demo --input .\ai\demo_input.json
```

## 4. Menjalankan Flutter Mobile App

```powershell
cd D:\HabitFit_AI\frontend\mobile
flutter pub get
flutter run --dart-define=BACKEND_URL=http://localhost:8000 --dart-define=SUPABASE_URL=https://your-project-ref.supabase.co --dart-define=SUPABASE_ANON_KEY=your-anon-key
```

> Untuk Android Emulator gunakan `BACKEND_URL=http://10.0.2.2:8000`.

## 5. Menjalankan Next.js Admin Dashboard

Salin `frontend/admin/.env.example` menjadi `frontend/admin/.env.local`, lalu jalankan:

```powershell
cd D:\HabitFit_AI\frontend\admin
npm install
npm run dev
```

Buka `http://localhost:3000`.
