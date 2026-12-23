// Presets for day logging. Plain string unions (not Prisma imports) so these
// are safe to use from client components.

export const FLOW_LEVELS = [
  "none",
  "spotting",
  "light",
  "medium",
  "heavy",
] as const;
export type Flow = (typeof FLOW_LEVELS)[number];

/** Flow levels that count as a period day. Spotting is shown but never
 *  starts a cycle or colours a day as menstrual. */
export const BLEEDING_LEVELS = ["light", "medium", "heavy"] as const;
export type BleedingFlow = (typeof BLEEDING_LEVELS)[number];

export function isBleeding(flow: Flow | null | undefined): flow is BleedingFlow {
  return flow === "light" || flow === "medium" || flow === "heavy";
}

export const FLOW_LABEL: Record<Flow, string> = {
  none: "None",
  spotting: "Spotting",
  light: "Light",
  medium: "Medium",
  heavy: "Heavy",
};

export const SYMPTOM_OPTIONS = [
  "cramps",
  "headache",
  "bloating",
  "fatigue",
  "backache",
  "nausea",
  "tender breasts",
  "acne",
  "cravings",
  "insomnia",
] as const;

export const MOOD_OPTIONS = [
  "calm",
  "happy",
  "energetic",
  "tired",
  "sad",
  "irritable",
  "anxious",
  "moody",
] as const;

export interface DayLogInput {
  date: string; // YYYY-MM-DD
  flow: Flow;
  symptoms: string[];
  mood: string[];
  notes: string;
}

export interface DayLogValues {
  flow: Flow;
  symptoms: string[];
  mood: string[];
  notes: string;
}
