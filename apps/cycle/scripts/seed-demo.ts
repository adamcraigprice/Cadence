// Fills a local database with a made-up history for demos and screenshots.
// Fabricated data only. Refuses to run against anything but localhost.
//
//   DATABASE_URL=postgresql://…@localhost/… pnpm --filter cycle seed:demo you@example.com

import { prisma } from "@repo/db";
import { addDays } from "../lib/dates";
import type { LogRow } from "../lib/cycles";
import type { Flow } from "../lib/log-options";
import { writeLogs } from "../lib/store";
import { todayKeyIn } from "../lib/today";

const url = process.env.DATABASE_URL ?? "";
if (process.env.NODE_ENV === "production" || !/@(localhost|127\.0\.0\.1)[:/]/.test(url)) {
  console.error("seed-demo only runs against a local database.");
  process.exit(1);
}

// Small deterministic PRNG so every run draws the same demo history.
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];

const LENGTHS = [29, 27, 30, 28, 31, 28, 29];
const PERIOD: Flow[][] = [
  ["medium", "heavy", "heavy", "medium", "light"],
  ["heavy", "heavy", "medium", "light"],
  ["medium", "heavy", "medium", "light", "light"],
  ["medium", "heavy", "heavy", "medium", "light", "spotting"],
];

async function main() {
  const email = process.argv[2];
  if (!email) throw new Error("Pass the demo account's email.");
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new Error(`No user ${email}. Run the seed first.`);

  const today = todayKeyIn(process.env.DEMO_TZ ?? "America/Toronto");
  // Put "today" a little after ovulation in the current cycle, so the ring
  // shows every phase.
  let start = addDays(today, -(LENGTHS.reduce((a, b) => a + b, 0) + 16));
  const logs: LogRow[] = [];
  for (let c = 0; c <= LENGTHS.length; c++) {
    const flows = PERIOD[c % PERIOD.length];
    flows.forEach((flow, i) => {
      const day = addDays(start, i);
      if (day > today) return;
      logs.push({
        date: day,
        flow,
        symptoms: i < 2 ? (rand() > 0.3 ? ["cramps"] : []).concat(rand() > 0.6 ? ["fatigue"] : []) : rand() > 0.7 ? ["backache"] : [],
        mood: i === 0 && rand() > 0.4 ? ["tired"] : [],
        notes: "",
      });
    });
    const len = LENGTHS[c] ?? 29;
    // A few logs through the cycle: energy mid-cycle, PMS late luteal.
    const extra: [number, string[], string[]][] = [
      [9, [], [pick(["energetic", "happy", "calm"])]],
      [13, rand() > 0.5 ? ["bloating"] : [], [pick(["happy", "energetic"])]],
      [len - 5, ["tender breasts"], [pick(["irritable", "moody"])]],
      [len - 3, ["bloating", "cravings"], [pick(["anxious", "moody", "tired"])]],
      [len - 2, rand() > 0.5 ? ["acne"] : ["headache"], []],
    ];
    for (const [offset, symptoms, mood] of extra) {
      const day = addDays(start, offset);
      if (day > today) continue;
      logs.push({ date: day, flow: "none", symptoms, mood, notes: "" });
    }
    start = addDays(start, len);
  }
  const last = logs.findLast((l) => l.date <= today);
  if (last) last.notes = "Long walk after work, felt good.";

  await writeLogs(user.id, logs);
  console.log(`Wrote ${logs.length} demo days for ${email}.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
