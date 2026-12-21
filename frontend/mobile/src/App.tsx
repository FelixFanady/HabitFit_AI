import { useEffect, useState } from "react";
import { useHabitFitStore } from "./hooks/useHabitFitStore";
import { DeliberationScreen } from "./screens/DeliberationScreen";
import { IntroScreen } from "./screens/IntroScreen";
import { MainShell } from "./screens/MainShell";
import { OnboardingScreen } from "./screens/OnboardingScreen";
import { PlanSummaryScreen } from "./screens/PlanSummaryScreen";
import { ProcessingScreen } from "./screens/ProcessingScreen";
import { RegisterScreen } from "./screens/RegisterScreen";
import type { AppStage } from "./types/habitfit";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function App() {
  const store = useHabitFitStore();
  // Sesi tersimpan: refresh langsung ke aplikasi. Tanpa sesi: layar daftar/masuk.
  const [stage, setStage] = useState<AppStage>(() =>
    !store.session
      ? "register"
      : store.onboarded
        ? "main"
        : store.introSeen
          ? "onboarding"
          : "intro"
  );

  // Sesi berakhir atau pengguna keluar: kembali ke layar daftar/masuk.
  useEffect(() => {
    if (!store.session && stage !== "register") setStage("register");
  }, [store.session, stage]);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installDismissed, setInstallDismissed] = useState(false);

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

  if (stage === "register") {
    return (
      <RegisterScreen
        profile={store.profile}
        consent={store.consent}
        onConsentChange={store.setConsent}
        onFillSample={store.fillSampleData}
        onSubmit={async (data, mode) => {
          const result = await store.authenticate(data, mode);
          if (result.ok) {
            setStage(result.onboarded ? "main" : result.showIntro ? "intro" : "onboarding");
          }
          return result;
        }}
      />
    );
  }

  if (stage === "intro") {
    return (
      <IntroScreen
        finishLabel={store.onboarded ? "Selesai" : "Mulai"}
        onFinish={() => {
          store.markIntroSeen();
          // Pengguna lama yang membuka ulang tutorial kembali ke aplikasi dan melihat tur tiap tab lagi,
          // pengguna baru lanjut mengisi data.
          if (store.onboarded) store.replayAllTours();
          setStage(store.onboarded ? "main" : "onboarding");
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
        agentStates={store.agentStates}
        isDeliberating={store.isDeliberating}
        isSynthesizing={store.isSynthesizing}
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
      onShowIntro={() => setStage("intro")}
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
