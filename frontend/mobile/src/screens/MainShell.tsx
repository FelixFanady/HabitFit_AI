import { useState } from "react";
import {
  Bell,
  Calendar,
  Home,
  TrendingUp,
  User,
  Utensils,
} from "lucide-react";
import { BrandHeader, InstallPwaBanner } from "../components/ui";
import { HomeTab } from "./tabs/HomeTab";
import { NutritionTab } from "./tabs/NutritionTab";
import { ProfileTab } from "./tabs/ProfileTab";
import { ProgressTab } from "./tabs/ProgressTab";
import { ScheduleTab } from "./tabs/ScheduleTab";
import type { MainTab } from "../types/habitfit";
import type { useHabitFitStore } from "../hooks/useHabitFitStore";

const TAB_TITLES: Record<MainTab, string> = {
  beranda: "Beranda",
  jadwal: "Jadwal",
  nutrisi: "Nutrisi",
  progres: "Progres",
  profil: "Profil",
};

export function MainShell({
  store,
  canInstallPwa,
  onInstallPwa,
  onDismissInstall,
  onReplan,
  onResetAll,
}: {
  store: ReturnType<typeof useHabitFitStore>;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onDismissInstall: () => void;
  onReplan: () => void;
  onResetAll: () => void;
}) {
  const [activeTab, setActiveTab] = useState<MainTab>("beranda");
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-canvas">
      <header className="sticky top-0 z-40 border-b border-border bg-canvas px-4 py-3">
        <div className="flex items-center justify-between">
          <BrandHeader subtitle={TAB_TITLES[activeTab]} />
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Notifikasi"
              onClick={() =>
                showToast(
                  "Medical AI aktif: menu berisiko alergi & maag otomatis disaring."
                )
              }
              className="flex h-9 w-9 items-center justify-center rounded-full text-ink hover:bg-surface"
            >
              <Bell className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Profil"
              onClick={() => setActiveTab("profil")}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-orangeDark text-white"
            >
              <User className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div className="mx-4 mt-3 rounded-[10px] bg-ink px-3 py-2 text-xs font-medium text-white">
          {toast}
        </div>
      )}

      <main className="flex-1 px-4 pb-24 pt-4">
        <InstallPwaBanner
          canInstall={canInstallPwa}
          onInstall={onInstallPwa}
          onDismiss={onDismissInstall}
        />

        {activeTab === "beranda" && (
          <HomeTab
            profile={store.profile}
            coordinatorBanner={store.coordinatorBanner}
            targetCalories={store.targetCalories}
            consumedCalories={store.consumedCalories}
            remainingCalories={store.remainingCalories}
            targetProteinG={store.targetProteinG}
            consumedProtein={store.consumedProtein}
            agendas={store.agendas}
            latestWeight={store.latestWeight}
            streakDays={store.streakDays}
            onToggleAgenda={store.toggleAgenda}
            onSwitchTab={setActiveTab}
          />
        )}

        {activeTab === "jadwal" && (
          <ScheduleTab
            weeklyRoutines={store.weeklyRoutines}
            onAddAgenda={store.addAgenda}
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
            safeRecommendedMeals={store.safeRecommendedMeals}
            filteredOutMealsCount={store.filteredOutMealsCount}
            onAddMeal={store.addMealLog}
            onRemoveMeal={store.removeMealLog}
            onScanPhoto={store.scanFoodPhoto}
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
            onSaveWeight={store.addWeightEntry}
          />
        )}

        {activeTab === "profil" && (
          <ProfileTab
            profile={store.profile}
            targetCalories={store.targetCalories}
            targetProteinG={store.targetProteinG}
            onReplan={onReplan}
            onResetAll={onResetAll}
          />
        )}
      </main>

      <nav className="pb-safe fixed bottom-0 left-1/2 z-40 w-full max-w-md -translate-x-1/2 border-t border-border bg-surface">
        <div className="grid h-16 grid-cols-5">
          {(
            [
              { id: "beranda", label: "Beranda", icon: Home },
              { id: "jadwal", label: "Jadwal", icon: Calendar },
              { id: "nutrisi", label: "Nutrisi", icon: Utensils },
              { id: "progres", label: "Progres", icon: TrendingUp },
              { id: "profil", label: "Profil", icon: User },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] transition-colors ${
                  active ? "font-semibold text-brand-orange" : "text-muted"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
