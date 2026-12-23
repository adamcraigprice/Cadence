import { test } from "node:test";
import assert from "node:assert/strict";
import { groupIntoCycles, toCycleData, type LogRow } from "./cycles";
import type { Flow } from "./log-options";

// Fabricated logs only (not real data).
const log = (date: string, flow: Flow = "none", extra: Partial<LogRow> = {}): LogRow => ({
  date,
  flow,
  symptoms: [],
  mood: [],
  notes: "",
  ...extra,
});

test("a bleeding day after a long gap starts a new cycle", () => {
  const { cycles } = groupIntoCycles([
    log("2026-01-01", "heavy"),
    log("2026-01-02", "medium"),
    log("2026-01-29", "light"),
    log("2026-01-30", "medium"),
  ]);
  assert.deepEqual(
    cycles.map((c) => [c.start, c.end]),
    [
      ["2026-01-01", "2026-01-28"],
      ["2026-01-29", null],
    ],
  );
});

test("a missed day inside a period doesn't split it", () => {
  const { cycles } = groupIntoCycles([
    log("2026-03-01", "medium"),
    log("2026-03-03", "light"),
  ]);
  assert.equal(cycles.length, 1);
});

test("spotting never starts a cycle", () => {
  const { cycles, orphans } = groupIntoCycles([
    log("2026-02-10", "spotting"),
    log("2026-02-12", "medium"),
  ]);
  assert.equal(cycles[0].start, "2026-02-12");
  assert.equal(orphans.length, 1);
});

test("symptom days join the cycle they fall in; empty logs drop", () => {
  const { cycles } = groupIntoCycles([
    log("2026-01-01", "heavy"),
    log("2026-01-14", "none", { symptoms: ["bloating"] }),
    log("2026-01-15"),
  ]);
  assert.equal(cycles[0].logs.length, 2);
});

test("toCycleData keeps flow levels and only bleeding days as flowDays", () => {
  const { cycles } = groupIntoCycles([
    log("2026-01-01", "heavy"),
    log("2026-01-02", "spotting"),
  ]);
  const [c] = toCycleData(cycles);
  assert.deepEqual(c.flowDays, ["2026-01-01"]);
  assert.equal(c.flow?.["2026-01-02"], "spotting");
});
