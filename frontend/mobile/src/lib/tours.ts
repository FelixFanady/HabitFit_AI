import { HOME_TOUR_STEPS, type TourStep } from "../components/HomeTour";
import type { MainTab } from "../types/habitfit";

/** Tur Shiba untuk setiap tab. Nilai `target` harus sama dengan atribut data-tour di tab itu. */
export const TAB_TOURS: Record<MainTab, TourStep[]> = {
  beranda: HOME_TOUR_STEPS,
  nutrisi: [
    {
      target: "nutri-target",
      pose: "analyzing_data",
      title: "Target harian",
      body: "Kalori dan protein yang sudah kamu makan hari ini, dibanding targetmu.",
    },
    {
      target: "nutri-logged",
      pose: "inspecting_checklist",
      title: "Tercatat hari ini",
      body: "Semua makananmu hari ini. Ada tanda bila makanan kurang aman untukmu.",
    },
    {
      target: "nutri-suggest",
      pose: "cheering_megaphone",
      title: "Saran Nutrition AI",
      body: "Menu yang aman untukmu. Tekan + untuk langsung mencatatnya.",
    },
    {
      target: "nutri-log",
      pose: "approved_thumbs_up",
      title: "Catat makanan",
      body: "Foto lewat Kamera atau Galeri, lalu AI menghitung gizinya. Bisa juga tambah manual.",
    },
    {
      target: "nutri-pantry",
      pose: "analyzing_data",
      title: "Siapkan Menu",
      body: "Foto isi dapurmu atau ketik bahannya, lalu AI menyarankan menu yang bisa dimasak.",
    },
  ],
  jadwal: [
    {
      target: "jadwal-calendar",
      pose: "friendly_greeting",
      title: "Pekan ini",
      body: "Sentuh tanggal untuk melihat jadwalnya. Tekan Sebulan untuk membuka kalender penuh.",
    },
    {
      target: "jadwal-day",
      pose: "inspecting_checklist",
      title: "Jadwal hari itu",
      body: "Urut sesuai jam. Ketuk agenda untuk mencentang, atau Mulai untuk latihan.",
    },
    {
      target: "jadwal-weekly",
      pose: "power_up_boost",
      title: "Latihan mingguan",
      body: "Geser ke samping untuk melihat semua latihan dari Fitness AI.",
    },
    {
      target: "jadwal-ai",
      pose: "conducting_orbs",
      title: "Saran dari 5 AI",
      body: "Geser kata kunci tiap agen, lalu ketuk untuk melihat penjelasannya.",
    },
  ],
  progres: [
    {
      target: "progres-summary",
      pose: "showing_progress",
      title: "Ringkasan",
      body: "Berat sekarang, target, dan seberapa jauh kamu sudah melangkah.",
    },
    {
      target: "progres-chart",
      pose: "analyzing_data",
      title: "Tren berat badan",
      body: "Sentuh titik grafik untuk melihat beratnya. Catat berat hari ini di bawah grafik.",
    },
    {
      target: "progres-eval",
      pose: "confident_orchestrator",
      title: "Evaluasi tren",
      body: "Dihitung dari catatanmu: arahnya sudah sesuai target atau belum.",
    },
    {
      target: "progres-history",
      pose: "motivated_ready",
      title: "Riwayat",
      body: "Lima catatan berat terbaru beserta perubahannya.",
    },
  ],
  profil: [
    {
      target: "profil-plan",
      pose: "confident_orchestrator",
      title: "Rencana aktif",
      body: "Target harian dari lima AI. Labelnya menunjukkan sumbernya: AI atau simulasi.",
    },
    {
      target: "profil-data",
      pose: "inspecting_checklist",
      title: "Data personal",
      body: "Data yang dipakai AI untuk menyusun rencanamu.",
    },
    {
      target: "profil-privacy",
      pose: "thoughtful_protection",
      title: "Privasi",
      body: "Izin AI bisa dicabut kapan saja. Tanpa izin, aplikasi memakai simulasi lokal.",
    },
    {
      target: "profil-actions",
      pose: "friendly_greeting",
      title: "Atur akunmu",
      body: "Ubah data untuk menyusun ulang rencana, buka tutorial lagi, atau keluar.",
    },
  ],
};

export const TOUR_LABELS: Record<MainTab, string> = {
  beranda: "Tur Beranda",
  nutrisi: "Tur Nutrisi",
  jadwal: "Tur Jadwal",
  progres: "Tur Progres",
  profil: "Tur Profil",
};
