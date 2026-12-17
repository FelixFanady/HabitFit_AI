# PWA HabitFit: build dengan Node, lalu disajikan Caddy (HTTPS otomatis + proxy /api ke backend).
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Di server, VITE_BACKEND_URL harus kosong: PWA memanggil /api di domain yang sama.
RUN rm -f .env.local .env && npm run build

FROM caddy:2-alpine
COPY --from=build /app/dist /srv
