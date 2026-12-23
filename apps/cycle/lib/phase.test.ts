import { test } from "node:test";
import assert from "node:assert/strict";
import {
  averageCycleLength,
  averagePeriodLength,
  buildPhaseMap,
  predictNextPeriod,
  type CycleData,
} from "./phase";
import { addDays } from "./dates";

// Fabricated history (not real data): three completed cycles of 28, 30 and
// 29 days, then an open cycle that started 2026-03-29.
function flowRun(start: string, len: number): string[] {
  return Array.from({ length: len }, (_, i) => addDays(start, i));
}

const history: CycleData[] = [
  { start: "2026-01-01", end: "2026-01-28", flowDays: flowRun("2026-01-01", 5) },
  { start: "2026-01-29", end: "2026-02-27", flowDays: flowRun("2026-01-29", 4) },
  { start: "2026-02-28", end: "2026-03-28", flowDays: flowRun("2026-02-28", 6) },
  { start: "2026-03-29", end: null, flowDays: flowRun("2026-03-29", 5) },
];

test("rolling average cycle length uses completed cycles only", () => {
  const { length, basedOn } = averageCycleLength(history);
  assert.equal(basedOn, 3);
  assert.equal(length, 29); // (28 + 30 + 29) / 3
});

test("defaults to 28 days with zero history", () => {
  assert.deepEqual(averageCycleLength([]), { length: 28, basedOn: 0 });
});

test("average period length from logged flow days", () => {
  assert.equal(averagePeriodLength(history), 5); // (5+4+6+5)/4
  assert.equal(averagePeriodLength([]), 5); // default
});

test("next period prediction is a range, not a single date", () => {
  const p = predictNextPeriod(history)!;
  assert.equal(p.start, addDays("2026-03-29", 29)); // 2026-04-27
  assert.equal(p.start, "2026-04-27");
  assert.equal(p.rangeStart, addDays("2026-03-29", 28)); // shortest cycle
  assert.equal(p.rangeEnd, addDays("2026-03-29", 30)); // longest cycle
  assert.equal(p.basedOn, 3);
  assert.equal(p.end, "2026-05-01"); // 5-day predicted period
});

test("prediction with a single cycle falls back to a ±3 day range", () => {
  const one: CycleData[] = [
    { start: "2026-06-01", end: null, flowDays: flowRun("2026-06-01", 5) },
  ];
  const p = predictNextPeriod(one)!;
  assert.equal(p.start, "2026-06-29"); // 28-day default
  assert.equal(p.rangeStart, "2026-06-26");
  assert.equal(p.rangeEnd, "2026-07-02");
  assert.equal(p.basedOn, 0);
});

test("phase map: menstrual follows logged flow days exactly", () => {
  const map = buildPhaseMap(history, "2026-01-01", "2026-04-30", "2026-04-01");
  assert.equal(map.get("2026-01-01")?.phase, "menstrual");
  assert.equal(map.get("2026-01-05")?.phase, "menstrual");
  assert.equal(map.get("2026-01-06")?.phase, "follicular");
  // Second cycle logged only 4 flow days.
  assert.equal(map.get("2026-02-01")?.phase, "menstrual");
  assert.equal(map.get("2026-02-02")?.phase, "follicular");
});

test("phase map: ovulation is a 5-day window at next start minus 14", () => {
  const map = buildPhaseMap(history, "2026-01-01", "2026-04-30", "2026-04-01");
  // Cycle 1's next start is 2026-01-29 → ovulation day 2026-01-15.
  assert.equal(map.get("2026-01-12")?.phase, "follicular");
  assert.equal(map.get("2026-01-13")?.phase, "ovulation");
  assert.equal(map.get("2026-01-15")?.phase, "ovulation");
  assert.equal(map.get("2026-01-17")?.phase, "ovulation");
  assert.equal(map.get("2026-01-18")?.phase, "luteal");
  assert.equal(map.get("2026-01-28")?.phase, "luteal");
});

test("phase map: past days are not predicted, future days are", () => {
  const map = buildPhaseMap(history, "2026-03-01", "2026-05-31", "2026-04-01");
  assert.equal(map.get("2026-03-30")?.predicted, false);
  assert.equal(map.get("2026-04-10")?.predicted, true);
  // Predicted next period (from 2026-04-27) shows as predicted menstrual.
  assert.equal(map.get("2026-04-27")?.phase, "menstrual");
  assert.equal(map.get("2026-04-27")?.predicted, true);
});

test("phase map: days before the first cycle have no phase", () => {
  const map = buildPhaseMap(history, "2025-12-01", "2026-01-31", "2026-04-01");
  assert.equal(map.get("2025-12-31"), undefined);
  assert.ok(map.get("2026-01-01"));
});

test("overdue open cycle stays luteal instead of showing phantom flow", () => {
  const overdue: CycleData[] = [
    { start: "2026-01-01", end: "2026-01-28", flowDays: flowRun("2026-01-01", 5) },
    { start: "2026-01-29", end: null, flowDays: flowRun("2026-01-29", 5) },
  ];
  // Predicted next start = 2026-02-26, but "today" is 2026-03-02 with no new
  // period logged — those overdue days must not be colored menstrual.
  const map = buildPhaseMap(overdue, "2026-02-20", "2026-03-05", "2026-03-02");
  assert.equal(map.get("2026-02-27")?.phase, "luteal");
  assert.equal(map.get("2026-03-02")?.phase, "luteal");
  // The synthetic future cycle begins only after today.
  assert.equal(map.get("2026-03-03")?.phase, "menstrual");
  assert.equal(map.get("2026-03-03")?.predicted, true);
});

import { cycleStats, fertileWindow, predictFlowByDay, todaySummary } from "./phase";

function withFlow(start: string, levels: string[], end: string | null): CycleData {
  const flow: Record<string, "light" | "medium" | "heavy"> = {};
  levels.forEach((l, i) => (flow[addDays(start, i)] = l as "light" | "medium" | "heavy"));
  return { start, end, flowDays: Object.keys(flow), flow };
}

const flowHistory: CycleData[] = [
  withFlow("2026-01-01", ["medium", "heavy", "medium", "light"], "2026-01-28"),
  withFlow("2026-01-29", ["heavy", "heavy", "medium", "light"], "2026-02-26"),
  withFlow("2026-02-27", ["medium", "heavy", "light", "light"], null),
];

test("expected flow per day is the mode, not an average", () => {
  assert.deepEqual(predictFlowByDay(flowHistory), ["medium", "heavy", "medium", "light"]);
});

test("expected flow tie goes to the most recent cycle", () => {
  const two = flowHistory.slice(1);
  // Day 3: medium (older) vs light (newer) → light.
  assert.equal(predictFlowByDay(two)[2], "light");
});

test("expected flow is null where nothing was ever logged", () => {
  const bare: CycleData[] = [{ start: "2026-01-01", end: null, flowDays: flowRun("2026-01-01", 3) }];
  assert.deepEqual(predictFlowByDay(bare), [null, null, null]);
});

test("cycle stats", () => {
  const s = cycleStats(history);
  assert.equal(s.completed, 3);
  assert.equal(s.averageLength, 29);
  assert.equal(s.shortest, 28);
  assert.equal(s.longest, 30);
  assert.equal(s.averagePeriod, 5);
  assert.equal(s.cycles[3].length, null);
});

test("fertile window sits 14 days before the next period", () => {
  assert.deepEqual(fertileWindow("2026-04-27"), {
    start: "2026-04-08",
    end: "2026-04-14",
    peak: "2026-04-13",
  });
});

test("today summary: cycle day, period day and lateness", () => {
  const s = todaySummary(history, "2026-03-31")!;
  assert.equal(s.cycleDay, 3);
  assert.equal(s.periodDay, 3);
  assert.equal(s.phase, "menstrual");
  assert.equal(s.daysLate, 0);
  const late = todaySummary(history, "2026-05-02")!;
  assert.equal(late.daysLate, 4); // range ended 2026-04-28
});
