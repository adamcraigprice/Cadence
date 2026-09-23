// Cycle phase + prediction logic, per CLAUDE.md "Prediction logic".
// Pure functions over date keys so this is trivially unit-testable and
// never persisted — phases are always recomputed from Cycle + DayLog.

import { addDays, diffDays } from "./dates";

export type Phase = "menstrual" | "follicular" | "ovulation" | "luteal";

export interface CycleData {
  /** Cycle start date key. */
  start: string;
  /** Day before the next cycle starts; null while the cycle is open. */
  end: string | null;
  /** Date keys of days with logged flow (anything above "none"). */
  flowDays: string[];
}

export interface DayPhase {
  phase: Phase;
  /** True for days at or beyond today, and for synthesized future cycles. */
  predicted: boolean;
}

export const DEFAULT_CYCLE_LENGTH = 28;
export const DEFAULT_PERIOD_LENGTH = 5;
/** Luteal phase length — the more stable part of the cycle. */
const LUTEAL_DAYS = 14;
/** Ovulation window is ~5 days: the predicted day ± this. */
const OVULATION_HALF_WINDOW = 2;
const MAX_HISTORY = 6;

function sorted(cycles: CycleData[]): CycleData[] {
  return [...cycles].sort((a, b) => a.start.localeCompare(b.start));
}

/** Lengths of completed cycles (oldest → newest), capped at the last 6. */
export function completedCycleLengths(cycles: CycleData[]): number[] {
  const cs = sorted(cycles);
  const lengths: number[] = [];
  for (let i = 0; i < cs.length; i++) {
    if (i + 1 < cs.length) {
      lengths.push(diffDays(cs[i + 1].start, cs[i].start));
    } else if (cs[i].end) {
      lengths.push(diffDays(cs[i].end!, cs[i].start) + 1);
    }
  }
  return lengths.slice(-MAX_HISTORY);
}

/** Rolling average cycle length; 28-day default only with zero history. */
export function averageCycleLength(cycles: CycleData[]): {
  length: number;
  basedOn: number;
} {
  const lengths = completedCycleLengths(cycles);
  if (lengths.length === 0) return { length: DEFAULT_CYCLE_LENGTH, basedOn: 0 };
  const avg = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  return { length: Math.round(avg), basedOn: lengths.length };
}

/** Average logged period duration over recent cycles; 5-day default. */
export function averagePeriodLength(cycles: CycleData[]): number {
  const counts = sorted(cycles)
    .map((c) => c.flowDays.length)
    .filter((n) => n > 0)
    .slice(-MAX_HISTORY);
  if (counts.length === 0) return DEFAULT_PERIOD_LENGTH;
  return Math.round(counts.reduce((a, b) => a + b, 0) / counts.length);
}

export interface PeriodPrediction {
  /** Most likely next period start. */
  start: string;
  /** Predicted last day of that period. */
  end: string;
  /** Range the start could plausibly fall in — always show as a range. */
  rangeStart: string;
  rangeEnd: string;
  /** How many completed cycles the estimate is based on (0 = pure default). */
  basedOn: number;
}

export function predictNextPeriod(
  cycles: CycleData[],
): PeriodPrediction | null {
  const cs = sorted(cycles);
  if (cs.length === 0) return null;
  const last = cs[cs.length - 1];
  const { length, basedOn } = averageCycleLength(cycles);
  const start = addDays(last.start, length);
  const periodLen = averagePeriodLength(cycles);

  const lengths = completedCycleLengths(cycles);
  let rangeStart: string;
  let rangeEnd: string;
  if (lengths.length >= 2) {
    rangeStart = addDays(last.start, Math.min(...lengths));
    rangeEnd = addDays(last.start, Math.max(...lengths));
    if (rangeStart === rangeEnd) {
      rangeStart = addDays(rangeStart, -1);
      rangeEnd = addDays(rangeEnd, 1);
    }
  } else {
    // Little history — be honest about the uncertainty.
    rangeStart = addDays(start, -3);
    rangeEnd = addDays(start, 3);
  }
  return { start, end: addDays(start, periodLen - 1), rangeStart, rangeEnd, basedOn };
}

/** Last day of the consecutive flow run starting at the cycle's first day. */
function periodEndOf(cycle: CycleData, fallbackLen: number): string {
  const days = new Set(cycle.flowDays);
  if (days.size === 0) return addDays(cycle.start, fallbackLen - 1);
  let d = cycle.start;
  while (days.has(addDays(d, 1))) d = addDays(d, 1);
  return d;
}

/**
 * Phase for every day in [rangeStart, rangeEnd] that falls inside a known or
 * predicted cycle. Days before the first recorded cycle are absent (no phase).
 */
export function buildPhaseMap(
  cycles: CycleData[],
  rangeStart: string,
  rangeEnd: string,
  todayKey: string,
): Map<string, DayPhase> {
  const map = new Map<string, DayPhase>();
  const cs = sorted(cycles);
  if (cs.length === 0) return map;

  const { length: avgLen } = averageCycleLength(cycles);
  const periodLen = averagePeriodLength(cycles);

  const assignSegment = (
    segStart: string,
    segEnd: string,
    nextStart: string,
    flowDays: Set<string>,
    inferredPeriodEnd: string,
    synthetic: boolean,
  ) => {
    const ovulation = addDays(nextStart, -LUTEAL_DAYS);
    const ovStart = addDays(ovulation, -OVULATION_HALF_WINDOW);
    const ovEnd = addDays(ovulation, OVULATION_HALF_WINDOW);
    for (let d = segStart; d <= segEnd; d = addDays(d, 1)) {
      if (d < rangeStart || d > rangeEnd) continue;
      let phase: Phase;
      if (flowDays.has(d) || (flowDays.size === 0 && d <= inferredPeriodEnd)) {
        phase = "menstrual";
      } else if (d >= ovStart && d <= ovEnd) {
        phase = "ovulation";
      } else if (d < ovStart) {
        phase = "follicular";
      } else {
        phase = "luteal";
      }
      map.set(d, { phase, predicted: synthetic || d > todayKey });
    }
  };

  let futureStart: string | null = null;
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i];
    const isLast = i === cs.length - 1;
    let nextStart: string;
    if (!isLast) {
      nextStart = cs[i + 1].start;
    } else if (c.end) {
      nextStart = addDays(c.end, 1);
    } else {
      nextStart = addDays(c.start, avgLen);
    }
    // An open cycle running past its predicted end stays luteal until a new
    // period is actually logged — don't show phantom menstrual days.
    let segEnd = addDays(nextStart, -1);
    if (isLast && !c.end && todayKey > segEnd) segEnd = todayKey;
    assignSegment(
      c.start,
      segEnd,
      nextStart,
      new Set(c.flowDays),
      periodEndOf(c, periodLen),
      false,
    );
    if (isLast) futureStart = addDays(segEnd, 1);
  }

  // Synthesize predicted future cycles to cover the rest of the range.
  let start = futureStart!;
  for (let guard = 0; guard < 24 && start <= rangeEnd; guard++) {
    const nextStart = addDays(start, avgLen);
    const flowDays = new Set<string>();
    for (let k = 0; k < periodLen; k++) flowDays.add(addDays(start, k));
    assignSegment(
      start,
      addDays(nextStart, -1),
      nextStart,
      flowDays,
      addDays(start, periodLen - 1),
      true,
    );
    start = nextStart;
  }

  return map;
}
