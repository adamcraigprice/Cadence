import type { Phase } from "./phase";

export const PHASE_NAME: Record<Phase, string> = {
  menstrual: "Period",
  follicular: "Follicular",
  ovulation: "Ovulation",
  luteal: "Luteal",
};

/** One calm, general line per phase. Not medical advice; bodies vary. */
export const PHASE_LINE: Record<Phase, string> = {
  menstrual: "Energy often runs lower these days. Warmth and rest can help.",
  follicular: "Estrogen is rising, and many people feel their energy come back.",
  ovulation: "The most fertile days of the cycle, and often the most social.",
  luteal: "Progesterone peaks. PMS can show up toward the end of this phase.",
};

export const PHASE_VAR: Record<Phase, string> = {
  menstrual: "var(--color-phase-menstrual)",
  follicular: "var(--color-phase-follicular)",
  ovulation: "var(--color-phase-ovulation)",
  luteal: "var(--color-phase-luteal)",
};

export const PHASE_SOFT_VAR: Record<Phase, string> = {
  menstrual: "var(--color-phase-menstrual-soft)",
  follicular: "var(--color-phase-follicular-soft)",
  ovulation: "var(--color-phase-ovulation-soft)",
  luteal: "var(--color-phase-luteal-soft)",
};
