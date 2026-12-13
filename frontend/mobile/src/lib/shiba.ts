import analyzingData from "../assets/shiba/analyzing_data.webp";
import approvedThumbsUp from "../assets/shiba/approved_thumbs_up.webp";
import celebratingSuccess from "../assets/shiba/celebrating_success.webp";
import championHoverboard from "../assets/shiba/champion_hoverboard.webp";
import cheeringMegaphone from "../assets/shiba/cheering_megaphone.webp";
import conductingOrbs from "../assets/shiba/conducting_orbs.webp";
import confidentOrchestrator from "../assets/shiba/confident_orchestrator.webp";
import excitedWelcome from "../assets/shiba/excited_welcome.webp";
import friendlyGreeting from "../assets/shiba/friendly_greeting.webp";
import goal100Achieved from "../assets/shiba/goal_100_achieved.webp";
import inspectingChecklist from "../assets/shiba/inspecting_checklist.webp";
import motivatedReady from "../assets/shiba/motivated_ready.webp";
import powerUpBoost from "../assets/shiba/power_up_boost.webp";
import showingProgress from "../assets/shiba/showing_progress.webp";
import thoughtfulProtection from "../assets/shiba/thoughtful_protection.webp";

/** 15 pose maskot Shiba. Nama kunci sama dengan nama file sumber di folder Shiba/. */
export const SHIBA = {
  analyzing_data: analyzingData,
  approved_thumbs_up: approvedThumbsUp,
  celebrating_success: celebratingSuccess,
  champion_hoverboard: championHoverboard,
  cheering_megaphone: cheeringMegaphone,
  conducting_orbs: conductingOrbs,
  confident_orchestrator: confidentOrchestrator,
  excited_welcome: excitedWelcome,
  friendly_greeting: friendlyGreeting,
  goal_100_achieved: goal100Achieved,
  inspecting_checklist: inspectingChecklist,
  motivated_ready: motivatedReady,
  power_up_boost: powerUpBoost,
  showing_progress: showingProgress,
  thoughtful_protection: thoughtfulProtection,
} as const;

export type ShibaPose = keyof typeof SHIBA;

/** Pose Shiba di kartu target mengikuti kemajuan menuju berat target. */
export function poseForGoal(percent: number): ShibaPose {
  if (percent >= 100) return "goal_100_achieved";
  if (percent >= 50) return "showing_progress";
  if (percent > 0) return "power_up_boost";
  return "motivated_ready";
}
