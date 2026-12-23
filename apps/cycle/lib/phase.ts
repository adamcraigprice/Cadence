// Cycle phase + prediction logic, per CLAUDE.md "Prediction logic".
// Pure functions over date keys so this is trivially unit-testable and
// never persisted — phases are always recomputed from Cycle + DayLog.

import { addDays, diffDays } from "./dates";
import type { Flow } from "./log-options";

export type Phase = "menstrual" | "follicular" | "ovulation" | "luteal";

export interface CycleData {
  /** Cycle start date key. */
  start: string;
  /** Day before the next cycle starts; null while the cycle is open. */
  end: string | null;
  /** Date keys of period (bleeding) days. */
  flowDays: string[];
  /** Logged flow level per date key, where one was logged. */
  flow?: Record<string, Flow>;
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

const FLOW_RANK: Record<Flow, number> = {
  none: 0,
  spotting: 1,
  light: 2,
  medium: 3,
  heavy: 4,
};

/**
 * Expected flow for each day of the next period: for each day-of-period, the
 * most common level logged on that same day across recent cycles (the mode,
 * since flow is categorical). Ties go to the most recent cycle's value.
 * Days with no history come back as null — "unknown" beats a guess.
 */
export function predictFlowByDay(
  cycles: CycleData[],
  periodLength = averagePeriodLength(cycles),
): (Flow | null)[] {
  const recent = sorted(cycles)
    .filter((c) => c.flow && c.flowDays.length > 0)
    .slice(-MAX_HISTORY);
  const out: (Flow | null)[] = [];
  for (let i = 0; i < periodLength; i++) {
    const counts = new Map<Flow, { n: number; latest: number }>();
    recent.forEach((c, idx) => {
      const v = c.flow![addDays(c.start, i)];
      if (!v || v === "none") return;
      const prev = counts.get(v);
      counts.set(v, { n: (prev?.n ?? 0) + 1, latest: idx });
    });
    let best: Flow | null = null;
    let bestN = 0;
    let bestLatest = -1;
    for (const [v, { n, latest }] of counts) {
      if (n > bestN || (n === bestN && latest > bestLatest)) {
        best = v;
        bestN = n;
        bestLatest = latest;
      }
    }
    out.push(best);
  }
  return out;
}

export function flowRank(flow: Flow | null | undefined): number {
  return flow ? FLOW_RANK[flow] : 0;
}

export interface CycleStat {
  start: string;
  /** Null for the open, current cycle. */
  length: number | null;
  periodLength: number;
}

export interface CycleStats {
  cycles: CycleStat[];
  averageLength: number | null;
  shortest: number | null;
  longest: number | null;
  averagePeriod: number | null;
  completed: number;
}

export function cycleStats(cycles: CycleData[]): CycleStats {
  const cs = sorted(cycles);
  const stats: CycleStat[] = cs.map((c, i) => {
    const next = cs[i + 1];
    const length = next
      ? diffDays(next.start, c.start)
      : c.end
        ? diffDays(c.end, c.start) + 1
        : null;
    return { start: c.start, length, periodLength: c.flowDays.length };
  });
  const lengths = stats
    .map((s) => s.length)
    .filter((n): n is number => n !== null)
    .slice(-MAX_HISTORY);
  const periods = stats
    .map((s) => s.periodLength)
    .filter((n) => n > 0)
    .slice(-MAX_HISTORY);
  const avg = (xs: number[]) =>
    xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null;
  return {
    cycles: stats,
    averageLength: avg(lengths),
    shortest: lengths.length ? Math.min(...lengths) : null,
    longest: lengths.length ? Math.max(...lengths) : null,
    averagePeriod: avg(periods),
    completed: stats.filter((s) => s.length !== null).length,
  };
}

export interface Window {
  start: string;
  end: string;
  /** Estimated ovulation day inside the window. */
  peak: string;
}

/**
 * Estimated fertile window for the cycle that ends just before `nextStart`:
 * ovulation ≈ next period minus the luteal length, and the window runs from
 * five days before ovulation to the day after it.
 */
export function fertileWindow(nextStart: string): Window {
  const peak = addDays(nextStart, -LUTEAL_DAYS);
  return { start: addDays(peak, -5), end: addDays(peak, 1), peak };
}

export interface TodaySummary {
  cycleDay: number;
  phase: Phase;
  /** Average (or default) cycle length used for the current cycle. */
  cycleLength: number;
  periodLength: number;
  /** Day number within the period, when today is a period day. */
  periodDay: number | null;
  prediction: PeriodPrediction;
  /** Fertile window that is current or next to come. */
  fertile: Window;
  /** Days past the end of the predicted range, when no period is logged. */
  daysLate: number;
  expectedFlow: (Flow | null)[];
}

export function todaySummary(
  cycles: CycleData[],
  todayKey: string,
): TodaySummary | null {
  const cs = sorted(cycles);
  const prediction = predictNextPeriod(cs);
  if (!prediction) return null;
  const last = cs[cs.length - 1];
  if (todayKey < last.start) return null;
  const { length } = averageCycleLength(cs);
  const periodLength = averagePeriodLength(cs);
  const phaseMap = buildPhaseMap(cs, todayKey, todayKey, todayKey);
  const phase = phaseMap.get(todayKey)?.phase ?? "luteal";
  const cycleDay = diffDays(todayKey, last.start) + 1;

  let periodDay: number | null = null;
  if (last.flowDays.includes(todayKey)) {
    periodDay = last.flowDays.filter((d) => d <= todayKey).length;
  }

  let fertile = fertileWindow(prediction.start);
  if (todayKey > fertile.end) fertile = fertileWindow(addDays(prediction.start, length));

  const daysLate = Math.max(0, diffDays(todayKey, prediction.rangeEnd));

  return {
    cycleDay,
    phase,
    cycleLength: length,
    periodLength,
    periodDay,
    prediction,
    fertile,
    daysLate,
    expectedFlow: predictFlowByDay(cs, periodLength),
  };
}
