// Groups day logs into cycles. Cycles are derived, not hand-maintained: a
// cycle starts on a bleeding day that follows a long enough bleed-free gap,
// and runs until the day before the next one starts. Rebuilding from the
// logs every time keeps editing, importing and back-filling consistent.

import { addDays, diffDays } from "./dates";
import { isBleeding, type DayLogValues } from "./log-options";
import type { CycleData } from "./phase";

/** A bleeding day starts a new cycle if the last bleeding day was more than
 *  this many days earlier. Shorter gaps are the same period (a missed log). */
export const NEW_CYCLE_GAP = 10;

export interface LogRow extends DayLogValues {
  date: string;
}

export interface GroupedCycle {
  start: string;
  /** Day before the next cycle starts; null for the latest, open cycle. */
  end: string | null;
  logs: LogRow[];
}

export function hasContent(log: DayLogValues): boolean {
  return (
    log.flow !== "none" ||
    log.symptoms.length > 0 ||
    log.mood.length > 0 ||
    log.notes.trim().length > 0
  );
}

export function cycleStarts(logs: LogRow[]): string[] {
  const starts: string[] = [];
  let lastBleed: string | null = null;
  for (const log of [...logs].sort((a, b) => a.date.localeCompare(b.date))) {
    if (!isBleeding(log.flow)) continue;
    if (lastBleed === null || diffDays(log.date, lastBleed) > NEW_CYCLE_GAP) {
      starts.push(log.date);
    }
    lastBleed = log.date;
  }
  return starts;
}

/**
 * Split logs into cycles. Logs dated before the first period can't belong to
 * a cycle and come back as `orphans` so the caller can decide what to do.
 */
export function groupIntoCycles(input: LogRow[]): {
  cycles: GroupedCycle[];
  orphans: LogRow[];
} {
  const logs = input
    .filter(hasContent)
    .sort((a, b) => a.date.localeCompare(b.date));
  const starts = cycleStarts(logs);
  const cycles: GroupedCycle[] = starts.map((start, i) => ({
    start,
    end: i + 1 < starts.length ? addDays(starts[i + 1], -1) : null,
    logs: [],
  }));
  const orphans: LogRow[] = [];
  let ci = 0;
  for (const log of logs) {
    if (cycles.length === 0 || log.date < cycles[0].start) {
      orphans.push(log);
      continue;
    }
    while (ci + 1 < cycles.length && log.date >= cycles[ci + 1].start) ci++;
    cycles[ci].logs.push(log);
  }
  return { cycles, orphans };
}

export function toCycleData(cycles: GroupedCycle[]): CycleData[] {
  return cycles.map((c) => {
    const flow: CycleData["flow"] = {};
    for (const l of c.logs) if (l.flow !== "none") flow[l.date] = l.flow;
    return {
      start: c.start,
      end: c.end,
      flowDays: c.logs.filter((l) => isBleeding(l.flow)).map((l) => l.date),
      flow,
    };
  });
}
