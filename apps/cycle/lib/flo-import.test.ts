import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDateValue, parseFloExport, parseCsv } from "./flo-import";

const TODAY = "2026-12-01";

// Fabricated file shaped like the fields seen in Flo data exports. No real data.
const floLike = {
  operationalData: {
    cycles: [
      { cycle_id: "a", period_start_date: "2026-08-03T00:00:00.000Z", period_end_date: "2026-08-07T00:00:00.000Z" },
      { cycle_id: "b", period_start_date: "2026-08-31", period_end_date: "2026-09-04" },
    ],
    point_events_manual_v2: [
      { date: "2026-08-03", category: "Period", subcategory: "Heavy" },
      { date: "2026-08-04", category: "Period", subcategory: "Medium" },
      { date: "2026-08-15", category: "Symptom", subcategory: "Cramps" },
      { date: "2026-08-15", category: "Mood", subcategory: "Anxious" },
      { date: "2026-08-20", category: "Symptom", subcategory: "Elbow glitter" },
      { date: "2026-09-28", category: "Period", subcategory: "Light" },
      { date: "2026-09-29", category: "Period", subcategory: "Medium" },
    ],
  },
};

test("reads Flo-style ranges and point events", () => {
  const r = parseFloExport(JSON.stringify(floLike), "export.json", TODAY);
  assert.equal(r.format, "json");
  assert.deepEqual(
    r.periods.map((p) => [p.start, p.end]),
    [
      ["2026-08-03", "2026-08-07"],
      ["2026-08-31", "2026-09-04"],
      ["2026-09-28", "2026-09-29"],
    ],
  );
  assert.equal(r.periods[0].flows["2026-08-03"], "heavy");
  assert.equal(r.periods[0].flows["2026-08-05"], undefined); // unknown stays blank
  const aug15 = r.days.find((d) => d.date === "2026-08-15")!;
  assert.deepEqual(aug15.symptoms, ["cramps"]);
  assert.deepEqual(aug15.mood, ["anxious"]);
  assert.ok(r.unrecognized.includes("Elbow glitter"));
});

test("reads a CSV with flow and symptom columns", () => {
  const csv = [
    "Date,Flow,Symptoms,Notes",
    "2026-10-01,heavy,\"cramps, back pain\",",
    "2026-10-02,medium,,",
    "2026-10-03,light,headache,",
    "2026-10-20,,bloating,",
  ].join("\n");
  const r = parseFloExport(csv, "flo.csv", TODAY);
  assert.equal(r.format, "csv");
  assert.deepEqual(r.periods.map((p) => [p.start, p.end]), [["2026-10-01", "2026-10-03"]]);
  assert.deepEqual(r.days.find((d) => d.date === "2026-10-01")?.symptoms, ["cramps", "backache"]);
});

test("ambiguous and implausible dates are skipped, not guessed", () => {
  assert.equal(parseDateValue("03/05/2026", TODAY), null);
  assert.equal(parseDateValue("25/05/2026", TODAY), "2026-05-25");
  assert.equal(parseDateValue("2026-02-30", TODAY), null);
  assert.equal(parseDateValue("2031-01-01", TODAY), null);
});

test("epoch seconds and milliseconds both parse", () => {
  assert.equal(parseDateValue(1735689600, TODAY), "2025-01-01");
  assert.equal(parseDateValue(1735689600000, TODAY), "2025-01-01");
});

test("bad JSON returns a warning instead of throwing", () => {
  const r = parseFloExport("{not json", "x.json", TODAY);
  assert.equal(r.periods.length, 0);
  assert.match(r.warnings[0], /valid JSON/);
});

test("csv reader handles quotes", () => {
  assert.deepEqual(parseCsv('a,b\n"x, y","he said ""hi"""\n'), [
    ["a", "b"],
    ["x, y", 'he said "hi"'],
  ]);
});
