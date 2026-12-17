# Backend HabitFit (FastAPI + penjadwal Web Push). Build dari root repo:
#   docker compose build backend
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

COPY backend/requirements.txt backend/requirements.txt
RUN pip install -r backend/requirements.txt

COPY ai ai
COPY backend backend

# Jalan sebagai pengguna biasa. /app/data menyimpan database akun (dipasang sebagai volume).
RUN useradd --system --uid 10001 --home /app app \
    && mkdir -p /app/data \
    && chown app:app /app/data
USER app

EXPOSE 8000

# Satu worker: batas permintaan dan penjadwal push berjalan di dalam satu proses.
# Port 8000 tidak dibuka ke luar, hanya Caddy di jaringan Docker yang bisa memanggilnya.
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1", "--proxy-headers", "--forwarded-allow-ips=*"]
