# HabitFit AI

Platform multi-agent untuk personalisasi pola hidup sehat dan nutrisi harian, selaras
dengan SDG 3 (Good Health and Well-Being).

## Struktur proyek

- `ai/`: lapisan kecerdasan multi-agent dan orchestration (fokus saat ini).
  - `habitfit.py`: `HabitFitCoordinator`, Main Control Agent dan safety gate.
  - `openrouter_client.py`: client OpenRouter, model chain, timeout, dan fallback.
  - `agent_base.py`: kontrak prompt serta format pertimbangan auditabel bersama.
  - `subagents/`: lima specialist agent dengan prompt masing-masing:
    - `medical_ai.py`
    - `nutrition_ai.py`
    - `fitness_ai.py`
    - `behavioral_ai.py`
    - `progress_ai.py`
  - `input_contract.py`, `demo_input.json`, dan `run_demo.py`: validasi input serta demo CLI.
- `backend/`: placeholder API untuk fase berikutnya.
- `frontend/`: placeholder UI web/mobile untuk fase berikutnya.

## Arsitektur AI

`HabitFitCoordinator` adalah **Main Control Agent**. Ia mengutamakan **Medical AI**
lebih dulu untuk membuat batas keamanan. Setelah itu Nutrition, Fitness, Behavioral,
dan Progress AI dipanggil paralel dengan batas tersebut sebagai konteks, lalu HabitFit
menyatukan hasilnya menjadi rencana harian JSON.

1. **Nutrition AI** — makanan, makro, hidrasi, dan substitusi.
2. **Medical AI** — guardrail kondisi kesehatan dan eskalasi risiko.
3. **Fitness AI** — aktivitas aman, progresif, dan sesuai jadwal.
4. **Behavioral AI** — kebiasaan, hambatan, serta adherence.
5. **Progress AI** — tren, evaluasi target, dan penyesuaian berkala.

Medical safety diprioritaskan saat ada konflik antar-rekomendasi. Sistem memberikan
informasi kesehatan umum, bukan diagnosis atau pengganti tenaga kesehatan.

## Transparansi hasil agen

Output runner menampilkan `agent_reasoning` **sebelum** ringkasan HabitFit. Setiap
agen menyediakan `auditable_rationale`: pertimbangan ringkas yang dapat ditinjau
(input yang digunakan, asumsi, batasan/risiko, dan alasan rekomendasi), plus
`model_used` dan `latency_ms`. Ini bukan chain-of-thought internal model.

Setelah kelima pendapat tampil, HabitFit menerima seluruh hasil tersebut dan membuat
`summary`, `safety_notes`, `today_plan`, `tracking`, dan `questions`. Field
`execution_metrics` memperlihatkan waktu tahap specialist, sintesis HabitFit, dan
total proses sehingga agen/model yang menjadi bottleneck dapat terlihat.

## Ketahanan model dan fallback

Setiap peran memiliki rantai model di `.env`: primary → fallback khusus →
`openrouter/free`. Client mengirim seluruh rantai tersebut ke OpenRouter melalui
field `models`; OpenRouter dapat memilih fallback saat model utama tidak tersedia.

Karena endpoint gratis dapat mengantre atau terkena rate limit, `OPENROUTER_TIMEOUT_SECONDS`
dibatasi 30 detik secara default. `OPENROUTER_MAX_LOCAL_ATTEMPTS=1` berarti satu
request sudah membawa seluruh fallback router, sehingga chain yang sama tidak diulang
secara lokal dan memperpanjang waktu tunggu. Naikkan ke `2` hanya bila Anda memang
menginginkan satu retry client-side tambahan setelah error transien (timeout, 429,
atau 5xx). Kegagalan autentikasi atau konfigurasi tidak diulang.

Model free dapat berubah, rate-limited, atau antre. Periksa katalog OpenRouter sebelum
mengunci model untuk produksi. Respons menyertakan `agent_models` untuk menunjukkan
model yang benar-benar menjawab.

## Konfigurasi OpenRouter

1. Buka `D:\HabitFit_AI\.env` lokal.
2. Isi `OPENROUTER_API_KEY` dengan API key OpenRouter Anda.
3. Atur daftar model per peran dengan `OPENROUTER_<ROLE>_MODELS`, dipisahkan koma.
4. Untuk mengurangi tunggu pada model free, gunakan:

```env
OPENROUTER_TIMEOUT_SECONDS=30
OPENROUTER_MAX_LOCAL_ATTEMPTS=1
```

5. Jangan commit `.env`; file ini sudah ada di `.gitignore`.

Gunakan `.env.example` sebagai template konfigurasi yang dapat dibagikan tanpa secret.

## Kontrak input demo

`D:\HabitFit_AI\ai\demo_input.json` sekarang merupakan contoh payload terstruktur.
Runner memvalidasi field inti sebelum request OpenRouter sehingga input keliru tidak
menghabiskan quota API.

**Wajib pada `profile`:** `age`, `sex`, `height_cm`, `weight_kg`, dan `goal`.

**Opsional tetapi sangat disarankan:**

- Target: `target_weight_kg`, `goal_timeline_weeks`, dan `activity_level`.
- Kerja/kuliah: `occupation_or_study`, `work_or_study_hours_per_day`, serta
  `work_or_study_schedule` (hari, jam mulai/selesai, dan gaya kerja duduk/aktif).
- Safety medis: `medical_history`, `family_history`, `food_allergies`,
  `medication_allergies`, `current_medications`, `supplements`, dan
  `injuries_or_limitations`. Gunakan `[]` jika dipastikan tidak ada; jangan mengisi
  array kosong bila data sebenarnya belum diketahui.
- Nutrisi: log `meals` terstruktur, `hydration_liters`, preferensi/restriksi diet,
  akses memasak, dan target kalori/protein bila sudah ditetapkan oleh profesional.
  Nutrition AI menghitung estimasi BMR, TDEE, rentang kalori target, serta protein
  bila data antropometri dan level aktivitas tersedia.
- Aktivitas: `available_minutes`, `schedule_blocks`, waktu olahraga pilihan,
  `exercise_context` (pengalaman, alat, aktivitas pilihan, hari aman latihan),
  `pain_level`, dan `symptoms_today`. Fitness AI kemudian memberi jadwal mingguan
  dengan hari latihan, durasi, intensitas, serta hari pemulihan.
- Adherence/progres: tidur, energi, stres, lapar, langkah, frekuensi latihan,
  rata-rata berat 7/30 hari, serta adherence score.
- Privasi: `privacy` menyimpan preferensi consent demo. Jangan memasukkan alamat,
  nomor identitas, rekam medis mentah, atau informasi sensitif yang tidak diperlukan
  untuk rekomendasi.

Untuk backend production, validasi ini harus dilanjutkan dengan autentikasi, consent
tercatat, enkripsi data saat transit/tersimpan, audit access, retensi data, dan
kebijakan eskalasi tenaga kesehatan. AI saat ini memberi informasi umum, bukan
diagnosis atau resep medis.

## Menjalankan demo

Gunakan Python 3.10+ dan jalankan dari root proyek:

```powershell
# Cara paling aman di PowerShell (dari root proyek)
python -m ai.run_demo --input .\ai\demo_input.json

# Atau bila terminal berada di folder ai
python .\run_demo.py --input .\demo_input.json
```

Salin dan sesuaikan `ai/demo_input.json` dengan data pengguna. Input inline JSON juga
didukung, tetapi file dianjurkan di PowerShell agar tanda kutip JSON tidak hilang saat
meneruskannya ke Python.

Tanpa API key, program berhenti dengan pesan konfigurasi yang aman dan tidak mengirim
request apa pun.
