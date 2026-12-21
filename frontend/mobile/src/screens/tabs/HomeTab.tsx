import { Bell, BellRing, Check, ChevronRight, Clock, Flame, Scale, Sparkles, Utensils } from "lucide-react";
import { HomeTour } from "../../components/HomeTour";
import { ShibaMascot } from "../../components/ShibaMascot";
import { poseForGoal } from "../../lib/shiba";
import { AgentPill, MedicalDisclaimer, SectionTitle } from "../../components/ui";
import { ScrollList } from "../../components/ScrollList";
import { computeBmi } from "../../lib/api";
import { coordinatorLine } from "../../lib/health";
import { upcomingAgendas } from "../../lib/notifications";
import type { AgendaItem, AiPlan, MainTab, UserProfile } from "../../types/habitfit";

function greeting() {
  const h = new Date().getHours();
  if (h < 11) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 18) return "Selamat sore";
  return "Selamat malam";
}

export function HomeTab({
  profile,
  coordinatorBanner,
  aiPlan,
  goalPercent,
  targetCalories,
  consumedCalories,
  remainingCalories,
  targetProteinG,
  consumedProtein,
  agendas,
  latestWeight,
  streakDays,
  onToggleAgenda,
  onSwitchTab,
  onOpenNotifications,
  notificationsOn = false,
  weightLoggedToday = false,
  tourOpen = false,
  onTourFinish = () => undefined,
}: {
  profile: UserProfile;
  coordinatorBanner: string;
  aiPlan: AiPlan | null;
  /** Kemajuan menuju berat target, 0 sampai 100. Menentukan pose Shiba. */
  goalPercent: number;
  targetCalories: number;
  consumedCalories: number;
  remainingCalories: number;
  targetProteinG: number;
  consumedProtein: number;
  agendas: AgendaItem[];
  latestWeight: number;
  streakDays: number;
  onToggleAgenda: (id: string) => void;
  onSwitchTab: (tab: MainTab) => void;
  /** Buka lembar notifikasi dari lonceng. */
  onOpenNotifications: () => void;
  /** Pengingat agenda sedang aktif. Lonceng berubah warna dan menampilkan jumlah pengingat. */
  notificationsOn?: boolean;
  /** Berat hari ini sudah dicatat. Bila belum, Coordinator mengingatkan. */
  weightLoggedToday?: boolean;
  /** Tur Beranda bersama Shiba (pengguna baru). */
  tourOpen?: boolean;
  onTourFinish?: () => void;
}) {
  const completedCount = agendas.filter((a) => a.isCompleted).length;
  const agendaTitle = `Agenda Hari Ini (${completedCount}/${agendas.length})`;
  const calPct =
    targetCalories > 0 ? Math.min(100, Math.round((consumedCalories / targetCalories) * 100)) : 0;
  const bmi = computeBmi(profile);
  const remainingKg = Math.abs(latestWeight - profile.targetWeightKg)
    .toFixed(1)
    .replace(".", ",");
  const initial = profile.displayName.charAt(0).toUpperCase() || "H";
  const upcoming = upcomingAgendas(agendas);
  // Langkah berikutnya: agenda terdekat yang belum lewat, atau yang tertinggal bila semua sudah lewat.
  const nextAgenda = upcoming[0] ?? agendas.find((a) => !a.isCompleted) ?? null;
  const allDone = agendas.length > 0 && completedCount === agendas.length;
  const proteinGap = Math.max(0, Math.round(targetProteinG - consumedProtein));
  // Saran Coordinator dihitung dari data hari ini, masing-masing membuka tab yang relevan.
  const actions: { label: string; tab: MainTab }[] = [];
  if (consumedCalories === 0) actions.push({ label: "Belum catat makan", tab: "nutrisi" });
  else if (consumedCalories > targetCalories)
    actions.push({ label: `Lebih ${consumedCalories - targetCalories} kkal`, tab: "nutrisi" });
  if (proteinGap > 0 && consumedCalories > 0)
    actions.push({ label: `Protein kurang ${proteinGap} g`, tab: "nutrisi" });
  if (!weightLoggedToday) actions.push({ label: "Belum timbang hari ini", tab: "progres" });

  return (
    <div className="flex flex-col gap-6">
      {/* Sapaan */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[15px] text-ink/80">
            {greeting()}, {profile.displayName}!
          </p>
          <h1 className="mt-0.5 text-[20px] font-semibold tracking-tight text-ink">
            Siap jalani hari sehat?
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            aria-label={notificationsOn ? `Notifikasi aktif, ${upcoming.length} pengingat tersisa` : "Notifikasi"}
            onClick={onOpenNotifications}
            className={`relative flex h-12 w-12 items-center justify-center rounded-full shadow-card transition-colors ${
              notificationsOn ? "bg-brand-orange text-white" : "bg-surface text-ink"
            }`}
          >
            {notificationsOn ? <BellRing className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
            {notificationsOn && upcoming.length > 0 && (
              <span
                aria-hidden
                className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-ink px-1 text-[11px] font-bold tabular-nums text-white ring-2 ring-canvas"
              >
                {upcoming.length}
              </span>
            )}
          </button>
          <button
            type="button"
            aria-label="Profil"
            onClick={() => onSwitchTab("profil")}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-brand-orange to-brand-orangeDark text-[17px] font-semibold text-white shadow-card"
          >
            {initial}
          </button>
        </div>
      </div>

      {/* Kartu sorotan */}
      <div data-tour="summary" className="rounded-[24px] bg-surface p-4 shadow-card">
        <div className="flex items-center gap-3.5">
          <div className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-2xl bg-brand-orange text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/25">
              <Flame className="h-[18px] w-[18px]" />
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-[17px] font-semibold text-ink">
              Asupan {calPct}% dari target
            </p>
            <p className="text-[13px] text-muted">
              Sisa hari ini: {remainingCalories} kkal
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2">
          <Metric value={String(consumedCalories)} unit="KKAL" label="Kalori masuk" />
          <Metric
            value={`${Math.round(consumedProtein)}/${Math.round(targetProteinG)}`}
            unit="G"
            label="Protein"
          />
          <Metric value={String(streakDays)} unit="HARI" label="Runtun aktif" />
        </div>
      </div>

      {/* Target (gaya kartu tantangan) */}
      <section className="flex flex-col gap-3">
        <SectionTitle
          title="Target Kamu"
          actionLabel="Lihat progres"
          onAction={() => onSwitchTab("progres")}
        />
        <button
          type="button"
          onClick={() => onSwitchTab("progres")}
          data-tour="target"
          className="relative h-[180px] w-full overflow-hidden rounded-[24px] bg-gradient-to-br from-ink via-[#1d3358] to-brand-blue p-4 text-left text-white"
        >
          <svg
            aria-hidden
            viewBox="0 0 200 120"
            className="absolute -bottom-2 right-0 h-[150px] w-[220px] opacity-25"
          >
            <path d="M0 110 L60 70 L95 92 L140 40 L200 80 L200 120 L0 120 Z" fill="#F2683C" />
            <path d="M0 120 L80 85 L130 105 L200 95 L200 120 Z" fill="#FFFFFF" fillOpacity="0.5" />
          </svg>
          <ShibaMascot
            pose={poseForGoal(goalPercent)}
            size={150}
            priority
            className="absolute -bottom-1 right-0 drop-shadow-[0_6px_10px_rgba(0,0,0,0.3)]"
          />
          <span className="relative inline-flex rounded-lg bg-brand-orange px-2.5 py-1 text-[12px] font-medium">
            Kurang {remainingKg} kg lagi
          </span>
          <p className="relative mt-3 text-[28px] font-semibold leading-[30px]">
            Menuju
            <br />
            {Math.round(profile.targetWeightKg)} KG
          </p>
          <p className="relative mt-2 line-clamp-2 max-w-[56%] text-[13px] text-white/80">
            Sekarang {latestWeight.toFixed(1).replace(".", ",")} kg · BMI{" "}
            {bmi.value.toFixed(1).replace(".", ",")} ({bmi.category})
          </p>
        </button>
      </section>

      {/* Arahan coordinator */}
      <div data-tour="coordinator" className="rounded-[24px] bg-surface p-4 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                aiPlan?.source === "local"
                  ? "bg-brand-orangeTint text-brand-orange"
                  : "bg-brand-blueTint text-brand-blue"
              }`}
            >
              <Sparkles className="h-[18px] w-[18px]" />
            </span>
            <div>
              <p
                className={`text-[13px] font-bold leading-tight ${
                  aiPlan?.source === "local" ? "text-brand-orangeDark" : "text-brand-blue"
                }`}
              >
                {aiPlan?.source === "local" ? "Simulasi lokal" : "Coordinator AI"}
              </p>
              <p className="text-[11px] text-muted">
                {aiPlan?.source === "local" ? "Bukan hasil AI" : "Arahan utama hari ini"}
              </p>
            </div>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              aiPlan?.source === "local"
                ? "bg-brand-orangeTint text-brand-orangeDark"
                : "bg-brand-blueTint text-brand-blue"
            }`}
          >
            {aiPlan?.source === "local" ? "Simulasi" : "Fokus hari ini"}
          </span>
        </div>

        <p data-coordinator-message className="mt-3 break-words text-[15px] font-medium leading-relaxed text-ink">
          {coordinatorLine(coordinatorBanner)}
        </p>

        {/* Langkah berikutnya: bisa langsung dicentang dari sini */}
        {nextAgenda ? (
          <div className="mt-3.5 flex items-center justify-between gap-3 rounded-2xl bg-canvas p-3">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-brand-blue">
                <Clock className="h-3 w-3 shrink-0" aria-hidden />
                <span>Berikutnya · {nextAgenda.timeLabel}</span>
              </p>
              {/* Kalimat agenda tampil utuh, turun ke baris berikutnya bila panjang */}
              <p className="mt-0.5 break-words text-[15px] font-semibold leading-snug text-ink">
                {nextAgenda.title}
              </p>
            </div>
            <button
              type="button"
              aria-label={`Tandai selesai: ${nextAgenda.title}`}
              onClick={() => onToggleAgenda(nextAgenda.id)}
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-brand-orange px-4 text-[12px] font-semibold text-white shadow-sm active:bg-brand-orangeDark"
            >
              <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden />
              Selesai
            </button>
          </div>
        ) : (
          allDone && (
            <div className="mt-3.5 flex items-center gap-2 rounded-2xl bg-brand-greenTint px-3.5 py-2.5 text-[13px] font-semibold text-brand-green">
              <Check className="h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden />
              <span>Semua agenda hari ini selesai!</span>
            </div>
          )
        )}

        {actions.length > 0 && (
          <div className={`mt-3 grid gap-2 ${actions.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
            {actions.slice(0, 2).map((action) => {
              const Icon = action.tab === "nutrisi" ? Utensils : Scale;
              return (
                <button
                  key={action.label}
                  type="button"
                  onClick={() => onSwitchTab(action.tab)}
                  className="flex min-h-[40px] items-center justify-between gap-2 rounded-2xl bg-brand-blueTint px-3 py-2 text-left text-[12px] font-semibold text-brand-blue active:bg-brand-blue/15"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    <span className="truncate">{action.label}</span>
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Agenda */}
      <section data-tour="agenda" className="flex flex-col gap-3">
        <SectionTitle
          title={agendaTitle}
          actionLabel="Lihat jadwal"
          onAction={() => onSwitchTab("jadwal")}
        />
        {agendas.length === 0 ? (
          <p className="rounded-[24px] bg-surface px-4 py-4 text-[13px] leading-relaxed text-muted shadow-card">
            Belum ada agenda. Susun rencana dari tab Profil, atau tambah agenda manual di tab Jadwal.
          </p>
        ) : (
          <ScrollList count={agendas.length} label="Agenda hari ini">
            {agendas.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onToggleAgenda(item.id)}
                className="flex h-[70px] w-full shrink-0 snap-start items-center gap-3.5 rounded-[24px] bg-surface px-4 text-left shadow-card"
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors ${
                    item.isCompleted
                      ? "border-brand-orange bg-brand-orange text-white"
                      : "border-border text-muted"
                  }`}
                >
                  {item.isCompleted ? (
                    <Check className="h-5 w-5" />
                  ) : (
                    <span className="text-[11px] font-semibold tabular-nums">{item.timeLabel}</span>
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className={`truncate text-[15px] font-medium ${
                      item.isCompleted ? "text-muted line-through" : "text-ink"
                    }`}
                  >
                    {item.title}
                  </p>
                  <p className="truncate text-[13px] text-muted">
                    {item.timeLabel} · {item.subtitle}
                  </p>
                </div>
                <AgentPill agent={item.agent} />
              </button>
            ))}
          </ScrollList>
        )}
      </section>

      <MedicalDisclaimer />

      {tourOpen && <HomeTour onFinish={onTourFinish} />}
    </div>
  );
}

function Metric({ value, unit, label }: { value: string; unit: string; label: string }) {
  return (
    <div className="min-w-0">
      <p className="flex items-baseline gap-1">
        <span className="tabular-nums text-[20px] font-semibold text-ink">{value}</span>
        <span className="text-[11px] text-ink/70">{unit}</span>
      </p>
      <p className="truncate text-[12px] text-muted">{label}</p>
    </div>
  );
}
