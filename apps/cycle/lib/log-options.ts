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

export const SYMPTOM_OPTIONS = [
  "cramps",
  "headache",
  "bloating",
  "fatigue",
  "backache",
  "nausea",
  "tender breasts",
  "acne",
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
