import { useEffect, useState } from "react";
import { useHabitFitStore } from "./hooks/useHabitFitStore";
import { DeliberationScreen } from "./screens/DeliberationScreen";
import { MainShell } from "./screens/MainShell";
import { OnboardingScreen } from "./screens/OnboardingScreen";
import { PlanSummaryScreen } from "./screens/PlanSummaryScreen";
import { ProcessingScreen } from "./screens/ProcessingScreen";
import { RegisterScreen } from "./screens/RegisterScreen";
import { isSupabaseConfigured } from "./lib/supabase";
import type { AppStage } from "./types/habitfit";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function App() {
  const store = useHabitFitStore();
  const [stage, setStage] = useState<AppStage | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installDismissed, setInstallDismissed] = useState(false);

  // Tentukan layar awal setelah status sesi diketahui, supaya refresh tidak kembali ke pendaftaran.
  useEffect(() => {
    if (stage !== null || !store.authReady) return;
    const signedIn = !isSupabaseConfigured || store.userId !== null;
    setStage(signedIn && store.onboarded ? "main" : "register");
  }, [stage, store.authReady, store.userId, store.onboarded]);

  // Sesi berakhir saat aplikasi sedang dipakai: kembali ke layar masuk.
  useEffect(() => {
    if (isSupabaseConfigured && store.authReady && store.userId === null && stage === "main") {
      setStage("register");
    }
  }, [store.authReady, store.userId, stage]);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  if (stage === null) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-sm text-muted" role="status">
        Memuat...
      </div>
    );
  }

  if (stage === "register") {
    return (
      <RegisterScreen
        profile={store.profile}
        consent={store.consent}
        onConsentChange={store.setConsent}
        onFillSample={store.fillSampleData}
        onSubmit={async (data, mode) => {
          const result = await store.authenticate(data, mode);
          if (result.ok) setStage(result.onboarded ? "main" : "onboarding");
          return result;
        }}
      />
    );
  }

  if (stage === "onboarding") {
    return (
      <OnboardingScreen
        profile={store.profile}
        onChangeProfile={store.setProfile}
        onComplete={() => setStage("processing")}
      />
    );
  }

  if (stage === "processing") {
    return (
      <ProcessingScreen
        isDeliberating={store.isDeliberating}
        onStartDeliberation={store.runDeliberation}
        onComplete={() => setStage("deliberation")}
      />
    );
  }

  if (stage === "deliberation") {
    return (
      <DeliberationScreen
        messages={store.deliberationMessages}
        isDeliberating={store.isDeliberating}
        providerSummary={store.providerSummary}
        onStartDeliberation={store.runDeliberation}
        onViewSummary={() => setStage("summary")}
      />
    );
  }

  if (stage === "summary") {
    return (
      <PlanSummaryScreen
        profile={store.profile}
        aiPlan={store.aiPlan}
        targetCalories={store.targetCalories}
        targetProteinG={store.targetProteinG}
        medicalAdjustmentNote={store.medicalAdjustmentNote}
        medicalAdjustmentDetail={store.medicalAdjustmentDetail}
        onEditData={() => setStage("onboarding")}
        onStartJourney={() => {
          store.completeOnboarding();
          setStage("main");
        }}
      />
    );
  }

  return (
    <MainShell
      store={store}
      canInstallPwa={Boolean(installPrompt) && !installDismissed}
      onInstallPwa={handleInstallPwa}
      onDismissInstall={() => setInstallDismissed(true)}
      onReplan={() => setStage("onboarding")}
      onSignOut={async () => {
        await store.signOut();
        setStage("register");
      }}
      onResetAll={async () => {
        await store.resetAllData();
        setStage("register");
      }}
    />
  );
}
