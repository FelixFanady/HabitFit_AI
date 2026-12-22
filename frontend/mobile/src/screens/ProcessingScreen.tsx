import { useEffect, useRef, useState } from "react";
import {
  Dumbbell,
  Leaf,
  Repeat,
  Shield,
  TrendingUp,
} from "./deliberationIcons";
import { ShibaMascot } from "../components/ShibaMascot";

interface ProcessingScreenProps {
  isDeliberating: boolean;
  onStartDeliberation: () => void;
  onComplete: () => void;
}

export function ProcessingScreen({
  isDeliberating,
  onStartDeliberation,
  onComplete,
}: ProcessingScreenProps) {
  const [minTimerDone, setMinTimerDone] = useState(false);
  const startedRef = useRef(false);

  useEffect(() => {
    if (!startedRef.current) {
      startedRef.current = true;
      onStartDeliberation();
    }
    // Give at least 2.8 seconds so the user can see the 5 AI thinking animation
    const timer = setTimeout(() => {
      setMinTimerDone(true);
    }, 2800);

    return () => clearTimeout(timer);
  }, [onStartDeliberation]);

  useEffect(() => {
    // Segera masuk ke DeliberationScreen setelah animasi pembuka selesai agar user melihat tiap AI membalas bertahap.
    if (minTimerDone) {
      const exitTimer = setTimeout(() => {
        onComplete();
      }, 250);
      return () => clearTimeout(exitTimer);
    }
  }, [minTimerDone, isDeliberating, onComplete]);

  // Satellite agent badges:
  // Container is 280x280, center is (140, 140).
  // Central circle radius is 56px (diameter 112px).
  // Orbit radius is 100px.
  // Angles:
  // 1. Top-Left: Green Leaf (Nutrition) -> angle 234°
  // 2. Top-Right: Red Shield (Medical) -> angle 306°
  // 3. Mid-Right: Blue Dumbbell (Fitness) -> angle 18°
  // 4. Bottom: Orange Repeat (Behavioral) -> angle 90°
  // 5. Mid-Left: Slate TrendingUp (Progress) -> angle 162°
  const satellites = [
    {
      id: "nutrition",
      name: "Nutrition AI",
      bgClass: "bg-[#2E7D5B]",
      icon: <Leaf className="h-5 w-5 text-white" />,
      angle: 234,
    },
    {
      id: "medical",
      name: "Medical AI",
      bgClass: "bg-[#C0392B]",
      icon: <Shield className="h-5 w-5 text-white" />,
      angle: 306,
    },
    {
      id: "fitness",
      name: "Fitness AI",
      bgClass: "bg-[#2457A6]",
      icon: <Dumbbell className="h-5 w-5 text-white" />,
      angle: 18,
    },
    {
      id: "behavioral",
      name: "Behavioral AI",
      bgClass: "bg-[#F2683C]",
      icon: <Repeat className="h-5 w-5 text-white" />,
      angle: 90,
    },
    {
      id: "progress",
      name: "Progress AI",
      bgClass: "bg-[#6B7684]",
      icon: <TrendingUp className="h-5 w-5 text-white" />,
      angle: 162,
    },
  ];

  // Kontainer 280x280 (pusat 140). Hub berdiameter 112 (radius 56), lencana 48 (radius 24).
  // Orbit 100 membuat jarak bersih 20px antara tepi hub dan tepi lencana, dan lencana
  // terluar (100 + 24 = 124) tetap di dalam kontainer (140) sehingga tidak terpotong.
  const centerCoord = 140;
  const orbitRadius = 100;
  const badgeRadius = 24; // 48px circle / 2

  return (
    <main
      role="status"
      aria-live="polite"
      className="mx-auto screen-pad flex min-h-dvh w-full max-w-md flex-col items-center justify-center bg-canvas select-none"
    >
      <div className="relative flex flex-col items-center">
        {/* Orbit Diagram Container */}
        <div className="relative flex h-[280px] w-[280px] items-center justify-center max-[340px]:scale-90">
          {/* Rotating Orbit Container */}
          <div className="agent-orbit-container absolute inset-0">
            {/* 5 Orbiting Satellite Badges */}
            {satellites.map((s) => {
              const rad = (s.angle * Math.PI) / 180;
              const left = centerCoord + orbitRadius * Math.cos(rad) - badgeRadius;
              const top = centerCoord + orbitRadius * Math.sin(rad) - badgeRadius;

              return (
                <div
                  key={s.id}
                  aria-label={s.name}
                  style={{
                    left: `${left}px`,
                    top: `${top}px`,
                  }}
                  className="absolute"
                >
                  {/* Counter-rotate the badge content so icons stay upright */}
                  <div className="agent-orbit-counter-rotate flex h-12 w-12 items-center justify-center rounded-full border-2 border-white shadow-float ring-2 ring-black/5 overflow-hidden">
                    <div className={`flex h-full w-full items-center justify-center ${s.bgClass}`}>
                      {s.icon}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Central Hub with Heartbeat - Put this AFTER orbit container so it is above */}
          <div
            className="agent-heartbeat-node z-10 flex h-[112px] w-[112px] items-center justify-center rounded-full border-2 border-[#F2683C] bg-white shadow-float"
          >
            <ShibaMascot pose="conducting_orbs" size={94} priority />
          </div>
        </div>

        {/* Text matching reference design: "Lima AI sedang berpikir..." */}
        <div className="mt-8 flex items-center justify-center">
          <p className="text-[17px] font-medium tracking-tight text-ink/90">
            Lima AI sedang berpikir<span className="inline-block animate-pulse">...</span>
          </p>
        </div>
      </div>
    </main>
  );
}
