import { useEffect, useRef, useState } from "react";
import { BarChart3, Calendar, Check, Home, Info, MessageCircle, User, Utensils } from "lucide-react";
import { ConfirmSheet } from "../components/ConfirmSheet";
import { GoalCelebration } from "../components/GoalCelebration";
import { HabitChatSheet } from "../components/HabitChatSheet";
import { HomeTour } from "../components/HomeTour";
import { NotificationSheet } from "../components/NotificationSheet";
import { WorkoutSession } from "../components/WorkoutSession";
import { InstallPwaBanner, OfflineBanner } from "../components/ui";
import { useAgendaReminders } from "../hooks/useAgendaReminders";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { notificationSupport } from "../lib/notifications";
import { disablePush, sendTestPush } from "../lib/push";
import { TAB_TOURS, TOUR_LABELS } from "../lib/tours";
import { HomeTab } from "./tabs/HomeTab";
import { NutritionTab } from "./tabs/NutritionTab";
import { ProfileTab } from "./tabs/ProfileTab";
import { ProgressTab } from "./tabs/ProgressTab";
import { ScheduleTab } from "./tabs/ScheduleTab";
import type { MainTab, WeeklyRoutine } from "../types/habitfit";
import type { useHabitFitStore } from "../hooks/useHabitFitStore";

const NAV_ITEMS = [
  { id: "beranda", label: "Beranda", icon: Home },
  { id: "jadwal", label: "Jadwal", icon: Calendar },
  { id: "nutrisi", label: "Nutrisi", icon: Utensils },
  { id: "progres", label: "Progres", icon: BarChart3 },
  { id: "profil", label: "Profil", icon: User },
] as const;

export function MainShell({
  store,
  canInstallPwa,
  onInstallPwa,
  onDismissInstall,
  onReplan,
  onShowIntro,
  onSignOut,
  onResetAll,
}: {
  store: ReturnType<typeof useHabitFitStore>;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onDismissInstall: () => void;
  onReplan: () => void;
  onShowIntro: () => void;
  onSignOut: () => void;
  onResetAll: () => void;
}) {
  const [activeTab, setActiveTab] = useState<MainTab>("beranda");
  // Toast: judul wajib, keterangan dan ikon centang opsional (dipakai untuk konfirmasi catat makanan).
  const [toast, setToast] = useState<{ title: string; detail?: string; success?: boolean } | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [pendingChatPrompt, setPendingChatPrompt] = useState<string | null>(null);
  const [workoutRoutine, setWorkoutRoutine] = useState<WeeklyRoutine | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const online = useOnlineStatus();
  const sessionToken = store.session?.token ?? null;
  const { pushActive } = useAgendaReminders(store.agendas, store.notificationsEnabled, sessionToken);

  // Setiap tab dibuka dari atas, bukan dari posisi scroll tab sebelumnya.
  useEffect(() => {
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [activeTab]);

  // Toast turun halus dari atas, tampil 2,6 detik, lalu naik lagi sebelum dilepas dari layar.
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimers = useRef<number[]>([]);
  const clearToastTimers = () => {
    toastTimers.current.forEach((id) => window.clearTimeout(id));
    toastTimers.current = [];
  };
  useEffect(() => clearToastTimers, []);

  const showToast = (msg: string | { title: string; detail?: string; success?: boolean }) => {
    clearToastTimers();
    setToast(typeof msg === "string" ? { title: msg } : msg);
    // Satu frame dulu dalam posisi tersembunyi, supaya transisi masuknya berjalan.
    toastTimers.current.push(window.setTimeout(() => setToastVisible(true), 20));
    toastTimers.current.push(window.setTimeout(() => setToastVisible(false), 2600));
    toastTimers.current.push(window.setTimeout(() => setToast(null), 2950));
  };

  const handleToggleAgenda = (id: string) => {
    const target = store.agendas.find((item) => item.id === id);
    const nextDone = target ? !target.isCompleted : true;
    store.toggleAgenda(id);
    showToast(
      nextDone
        ? {
            title: target ? `${target.title} selesai` : "Agenda selesai",
            detail: "Agenda hari ini diperbarui",
            success: true,
          }
        : {
            title: "Centang agenda dibatalkan",
            detail: target?.title,
          }
    );
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-canvas">
      {/* Wadah selalu ada supaya pembaca layar membacakan setiap pesan baru. */}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed left-1/2 top-[max(0.75rem,env(safe-area-inset-top))] z-[95] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2"
      >
        {toast && (
          <div
            className="rounded-2xl bg-ink px-4 py-3 text-xs font-medium text-white shadow-card transition-[translate,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-opacity"
            style={{
              opacity: toastVisible ? 1 : 0,
              translate: toastVisible ? "0 0" : "0 -16px",
            }}
          >
            <div className="flex items-center gap-2.5">
              {toast.success ? (
                <span aria-hidden className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-green">
                  <Check className="h-3.5 w-3.5" strokeWidth={3.5} />
                </span>
              ) : (
                <span aria-hidden className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-blue">
                  <Info className="h-3.5 w-3.5" strokeWidth={2.5} />
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold">{toast.title}</p>
                {toast.detail && <p className="mt-0.5 text-[12px] font-normal text-white/70">{toast.detail}</p>}
              </div>
            </div>
          </div>
        )}
      </div>

      <main className="flex-1 pb-[calc(7rem+env(safe-area-inset-bottom))] pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] pt-[max(1.5rem,env(safe-area-inset-top))]">
        <OfflineBanner online={online} />
        <InstallPwaBanner
          canInstall={canInstallPwa}
          onInstall={onInstallPwa}
          onDismiss={onDismissInstall}
        />

        {/* key berganti per tab, sehingga isi tab baru diputar ulang animasi fade-nya. */}
        <div key={activeTab} className="tab-fade">
        {activeTab === "beranda" && (
          <HomeTab
            profile={store.profile}
            coordinatorBanner={store.coordinatorBanner}
            aiPlan={store.aiPlan}
            goalPercent={store.goalPercent}
            targetCalories={store.targetCalories}
            consumedCalories={store.consumedCalories}
            remainingCalories={store.remainingCalories}
            targetProteinG={store.targetProteinG}
            consumedProtein={store.consumedProtein}
            agendas={store.agendas}
            latestWeight={store.latestWeight}
            streakDays={store.streakDays}
            onToggleAgenda={handleToggleAgenda}
            onSwitchTab={setActiveTab}
            onOpenNotifications={() => setNotificationsOpen(true)}
            notificationsOn={store.notificationsEnabled && notificationSupport() === "granted"}
            weightLoggedToday={store.weightLoggedToday}
          />
        )}

        {activeTab === "jadwal" && (
          <ScheduleTab
            aiPlan={store.aiPlan}
            weeklyRoutines={store.weeklyRoutines}
            agendas={store.agendas}
            activityDates={store.activityDates}
            onAddAgenda={(item) => {
              store.addAgenda(item);
              showToast({
                title: "Agenda tersimpan",
                detail: `${item.timeLabel} · ${item.title}`,
                success: true,
              });
            }}
            onReplan={onReplan}
            onBack={() => setActiveTab("beranda")}
            onToggleAgenda={handleToggleAgenda}
            onOpenWorkout={setWorkoutRoutine}
          />
        )}

        {activeTab === "nutrisi" && (
          <NutritionTab
            profile={store.profile}
            targetCalories={store.targetCalories}
            consumedCalories={store.consumedCalories}
            targetProteinG={store.targetProteinG}
            consumedProtein={store.consumedProtein}
            loggedMeals={store.loggedMeals}
            aiPlan={store.aiPlan}
            suggestedMeals={store.suggestedMeals}
            onReplan={onReplan}
            onAddMeal={(meal) => {
            store.addMealLog(meal);
            // Konfirmasi lewat toast atas, karena daftar "Makan hari ini" jauh di atas kartu menu.
            showToast({
              title: `${meal.name} dicatat`,
              detail: `${meal.caloriesKcal} kkal ditambahkan ke makanan hari ini`,
              success: true,
            });
            try {
              navigator.vibrate?.(10);
            } catch {
              // Perangkat tanpa getar.
            }
          }}
            onRemoveMeal={(id) => {
              const target = store.loggedMeals.find((item) => item.id === id);
              store.removeMealLog(id);
              showToast({
                title: target ? `${target.name} dihapus` : "Catatan makanan dihapus",
                detail: "Asupan hari ini diperbarui",
              });
            }}
            onScanPhoto={store.scanFoodPhoto}
            onOpenProfile={() => setActiveTab("profil")}
            onAskAi={(prompt) => {
              setPendingChatPrompt(prompt);
              setChatOpen(true);
            }}
            dailyMealsFresh={store.dailyMealsFresh}
            dailyMealsStatus={store.dailyMealsStatus}
            onEnsureDailyMeals={(force) => {
              void store.ensureDailyMeals(force).then((updated) => {
                if (force && updated) {
                  showToast({
                    title: "Menu baru siap",
                    detail: "Disusun oleh Nutrition AI sesuai profilmu",
                    success: true,
                  });
                }
              });
            }}
            onSuggestFromPantry={store.suggestFromPantry}
          />
        )}

        {activeTab === "progres" && (
          <ProgressTab
            profile={store.profile}
            weightHistory={store.weightHistory}
            latestWeight={store.latestWeight}
            totalWeightDrop={store.totalWeightDrop}
            streakDays={store.streakDays}
            progressEvalNote={store.progressEvalNote}
            consumedCalories={store.consumedCalories}
            consumedProtein={store.consumedProtein}
            dailyIntake={store.dailyIntake}
            targetCalories={store.targetCalories}
            activityDates={store.activityDates}
            weeklyReview={store.weeklyReview}
            weeklyReviewLoading={store.weeklyReviewStatus === "loading"}
            onEnsureWeeklyReview={(force) => {
              void store.ensureWeeklyReview(force).then((mode) => {
                if (force && (mode === "ai" || mode === "local")) {
                  showToast({
                    title: "Evaluasi mingguan diperbarui",
                    detail: mode === "ai" ? "Analisis 7 hari dari Progress AI" : "Dihitung dari catatanmu",
                    success: true,
                  });
                }
              });
            }}
            onSaveWeight={(weightKg) => {
              const wasLogged = store.weightLoggedToday;
              const ok = store.addWeightEntry(weightKg);
              if (ok !== false) {
                showToast({
                  title: wasLogged ? "Berat badan diperbarui" : "Berat badan tersimpan",
                  detail: `${weightKg.toFixed(1).replace(".", ",")} kg dicatat untuk hari ini`,
                  success: true,
                });
              }
              return ok;
            }}
            onBack={() => setActiveTab("beranda")}
          />
        )}

        {activeTab === "profil" && (
          <ProfileTab
            profile={store.profile}
            targetCalories={store.targetCalories}
            targetProteinG={store.targetProteinG}
            aiPlan={store.aiPlan}
            consent={store.consent}
            onConsentChange={(value) => {
              store.setConsent(value);
              showToast(
                value
                  ? {
                      title: "Izin pengolahan data aktif",
                      detail: "Fitur multi-agen AI dan Food Vision siap dipakai",
                      success: true,
                    }
                  : {
                      title: "Izin AI dicabut",
                      detail: "Aplikasi memakai simulasi lokal",
                    }
              );
            }}
            onReplan={onReplan}
            onShowIntro={onShowIntro}
            onSignOut={onSignOut}
            onResetAll={() => setConfirmReset(true)}
            onBack={() => setActiveTab("beranda")}
          />
        )}
        </div>
      </main>

      {confirmReset && (
        <ConfirmSheet
          danger
          title="Hapus semua data?"
          message="Semua data kesehatan di perangkat dan server akan dihapus, lalu kamu keluar. Tindakan ini tidak bisa dibatalkan."
          confirmLabel="Hapus dan keluar"
          onConfirm={() => {
            setConfirmReset(false);
            onResetAll();
          }}
          onCancel={() => setConfirmReset(false)}
        />
      )}

      {store.showGoalCelebration && (
        <GoalCelebration targetKg={store.profile.targetWeightKg} onClose={store.dismissGoalCelebration} />
      )}

      {notificationsOpen && (
        <NotificationSheet
          enabled={store.notificationsEnabled}
          agendas={store.agendas}
          onChange={(on) => {
            store.setNotificationsEnabled(on);
            if (!on) void disablePush(sessionToken);
            showToast(
              on
                ? {
                    title: "Pengingat agenda diaktifkan",
                    detail: "Notifikasi muncul saat jam agenda tiba",
                    success: true,
                  }
                : { title: "Pengingat agenda dimatikan" }
            );
          }}
          onClose={() => setNotificationsOpen(false)}
          pushActive={pushActive}
          onTestPush={sessionToken ? () => sendTestPush(sessionToken) : undefined}
        />
      )}

      {workoutRoutine && (
        <WorkoutSession
          routine={workoutRoutine}
          onLoad={store.loadWorkout}
          onComplete={() => {
            store.completeWorkout();
            showToast({
              title: "Latihan selesai dicatat",
              detail: "Aktivitas hari ini dan runtunmu diperbarui",
              success: true,
            });
          }}
          onClose={() => setWorkoutRoutine(null)}
        />
      )}

      {!store.showGoalCelebration && !workoutRoutine && !store.toursSeen[activeTab] && (
        <HomeTour
          key={activeTab}
          steps={TAB_TOURS[activeTab]}
          label={TOUR_LABELS[activeTab]}
          onFinish={() => store.finishTabTour(activeTab)}
        />
      )}

      {chatOpen && (
        <HabitChatSheet
          store={store}
          initialPrompt={pendingChatPrompt}
          onConsumeInitialPrompt={() => setPendingChatPrompt(null)}
          onNotify={showToast}
          onClose={() => setChatOpen(false)}
        />
      )}

      {/* Tombol mengambang untuk membuka Chatbot RAG HabitFit AI */}
      {!chatOpen && !workoutRoutine && (
        <button
          type="button"
          onClick={() => setChatOpen(true)}
          aria-label="Tanya HabitFit AI"
          className="fixed bottom-[calc(5.75rem+env(safe-area-inset-bottom))] right-4 z-40 flex h-12 items-center gap-2 rounded-full bg-brand-orange px-4 text-[13px] font-semibold text-white shadow-lg active:bg-brand-orangeDark"
        >
          <MessageCircle className="h-5 w-5" />
          <span>Tanya AI</span>
        </button>
      )}

      {/* Navigation bar berbentuk pill yang mengambang 16px di atas dasar layar (atau di atas home indicator iPhone). */}
      <nav className="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-40 w-full max-w-md -translate-x-1/2 pl-[max(0.875rem,env(safe-area-inset-left))] pr-[max(0.875rem,env(safe-area-inset-right))]">
        <div className="pointer-events-auto relative grid h-16 grid-cols-5 rounded-full bg-surface/90 px-1.5 shadow-[0_12px_32px_-10px_rgba(22,32,46,0.28),0_0_0_1px_rgba(22,32,46,0.04)] backdrop-blur-md">
          {/* Indikator pill yang bergeser ke tab aktif. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-1.5 w-[calc((100%-0.75rem)/5)] transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
            style={{
              transform: `translateX(${Math.max(0, NAV_ITEMS.findIndex((n) => n.id === activeTab)) * 100}%)`,
            }}
          >
            <div className="absolute inset-x-0.5 inset-y-1.5 rounded-full bg-brand-orangeTint" />
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? "page" : undefined}
                className={`relative z-10 flex flex-col items-center justify-center gap-0.5 text-[11px] transition-colors ${
                  active ? "font-semibold text-brand-orange" : "text-ink/80"
                }`}
              >
                <Icon
                  className="h-[21px] w-[21px]"
                  strokeWidth={active ? 2.3 : 1.7}
                  fill={active ? "currentColor" : "none"}
                  fillOpacity={active ? 0.18 : 0}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
