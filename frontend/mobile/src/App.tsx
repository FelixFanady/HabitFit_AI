import { useEffect, useState } from "react";
import { useHabitFitStore } from "./hooks/useHabitFitStore";
import { DeliberationScreen } from "./screens/DeliberationScreen";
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
  const [stage, setStage] = useState<AppStage>("register");
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(
    null
  );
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
        onFillSample={store.fillSampleData}
        onSubmit={async (data) => {
          await store.signUpOrContinue(data);
          setStage("onboarding");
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
        targetCalories={store.targetCalories}
        targetProteinG={store.targetProteinG}
        medicalAdjustmentNote={store.medicalAdjustmentNote}
        medicalAdjustmentDetail={store.medicalAdjustmentDetail}
        onEditData={() => setStage("onboarding")}
        onStartJourney={() => setStage("main")}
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
      onResetAll={() => {
        store.resetAllData();
        setStage("register");
      }}
    />
  );
}
