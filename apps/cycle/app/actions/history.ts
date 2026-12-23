"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db";
import { addDays, diffDays } from "@/lib/dates";
import { groupIntoCycles, type LogRow } from "@/lib/cycles";
import {
  FLOW_LEVELS,
  MOOD_OPTIONS,
  SYMPTOM_OPTIONS,
  isBleeding,
  type Flow,
} from "@/lib/log-options";
import { loadLogs, writeLogs } from "@/lib/store";

const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MAX_PERIOD_DAYS = 14;
const MAX_IMPORT_DAYS = 5000;

async function userId(): Promise<string> {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) redirect("/login");
  return id;
}

function revalidateAll() {
  for (const p of ["/", "/calendar", "/insights", "/settings"]) revalidatePath(p);
}

const latestAllowed = () => addDays(new Date().toISOString().slice(0, 10), 1);

function validDate(s: unknown): s is string {
  return typeof s === "string" && DATE_RE.test(s) && s >= "1990-01-01" && s <= latestAllowed();
}

export interface ActionState {
  ok: boolean;
  message: string;
}

/** Manual "add a past period" form. */
export async function addPastPeriod(_prev: ActionState | null, form: FormData): Promise<ActionState> {
  const uid = await userId();
  const start = form.get("start");
  const end = form.get("end") || start;
  const flow = form.get("flow");
  if (!validDate(start) || !validDate(end)) return { ok: false, message: "Pick a start and end date." };
  if (end < start) return { ok: false, message: "The end date is before the start date." };
  const len = diffDays(end, start) + 1;
  if (len > MAX_PERIOD_DAYS) return { ok: false, message: `That's ${len} days. A period entry can be ${MAX_PERIOD_DAYS} days at most.` };
  if (typeof flow !== "string" || !isBleeding(flow as Flow)) return { ok: false, message: "Choose how heavy it was." };

  const logs = await loadLogs(uid);
  const byDate = new Map(logs.map((l) => [l.date, l]));
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const existing = byDate.get(d);
    byDate.set(d, {
      date: d,
      flow: existing && isBleeding(existing.flow) ? existing.flow : (flow as Flow),
      symptoms: existing?.symptoms ?? [],
      mood: existing?.mood ?? [],
      notes: existing?.notes ?? "",
    });
  }
  await writeLogs(uid, [...byDate.values()]);
  revalidateAll();
  return { ok: true, message: `Added a ${len}-day period.` };
}

export interface ImportPayload {
  periods: { start: string; end: string; flows: Record<string, Flow> }[];
  days: { date: string; flow: Flow | null; symptoms: string[]; mood: string[] }[];
  /** Level for period days the file gave no flow for; picked by the person. */
  defaultFlow: Flow;
}

export async function importHistory(payload: ImportPayload): Promise<ActionState & { added?: number; kept?: number }> {
  const uid = await userId();
  if (!payload || !Array.isArray(payload.periods) || !Array.isArray(payload.days)) {
    return { ok: false, message: "Nothing to import." };
  }
  if (!isBleeding(payload.defaultFlow)) return { ok: false, message: "Choose a flow level for unlabelled days." };

  const incoming = new Map<string, LogRow>();
  const symptomSet = new Set<string>(SYMPTOM_OPTIONS);
  const moodSet = new Set<string>(MOOD_OPTIONS);

  for (const p of payload.periods.slice(0, 500)) {
    if (!validDate(p?.start) || !validDate(p?.end) || p.end < p.start) continue;
    if (diffDays(p.end, p.start) + 1 > MAX_PERIOD_DAYS) continue;
    for (let d = p.start; d <= p.end; d = addDays(d, 1)) {
      const given = p.flows?.[d];
      const flow = FLOW_LEVELS.includes(given as Flow) && isBleeding(given) ? given : payload.defaultFlow;
      incoming.set(d, { date: d, flow, symptoms: [], mood: [], notes: "" });
    }
  }
  for (const day of payload.days.slice(0, MAX_IMPORT_DAYS)) {
    if (!validDate(day?.date)) continue;
    const row = incoming.get(day.date) ?? { date: day.date, flow: "none" as Flow, symptoms: [], mood: [], notes: "" };
    if (day.flow === "spotting" && row.flow === "none") row.flow = "spotting";
    row.symptoms = [...new Set([...row.symptoms, ...(day.symptoms ?? []).filter((s) => symptomSet.has(s))])];
    row.mood = [...new Set([...row.mood, ...(day.mood ?? []).filter((m) => moodSet.has(m))])];
    incoming.set(day.date, row);
  }
  if (incoming.size > MAX_IMPORT_DAYS) return { ok: false, message: "That file has more days than Cadence can import at once." };

  // Anything already logged in Cadence wins over the file.
  const existing = await loadLogs(uid);
  const byDate = new Map(existing.map((l) => [l.date, l]));
  let added = 0;
  let kept = 0;
  for (const [date, row] of incoming) {
    if (byDate.has(date)) {
      kept++;
      continue;
    }
    byDate.set(date, row);
    added++;
  }
  const { dropped } = await writeLogs(uid, [...byDate.values()]);
  revalidateAll();
  const parts = [`Imported ${added} day${added === 1 ? "" : "s"}.`];
  if (kept) parts.push(`${kept} already in Cadence were left as they were.`);
  if (dropped) parts.push(`${dropped} came before the first period and were skipped.`);
  return { ok: true, message: parts.join(" "), added, kept };
}

/** Remove every log in one cycle (its period and the days after it). */
export async function deleteCycle(form: FormData): Promise<void> {
  const uid = await userId();
  const start = form.get("start");
  if (!validDate(start)) return;
  const logs = await loadLogs(uid);
  const { cycles } = groupIntoCycles(logs);
  const target = cycles.find((c) => c.start === start);
  if (!target) return;
  const remove = new Set(target.logs.map((l) => l.date));
  await writeLogs(uid, logs.filter((l) => !remove.has(l.date)));
  revalidateAll();
}

export async function deleteAllData(_prev: ActionState | null, form: FormData): Promise<ActionState> {
  const uid = await userId();
  if (form.get("confirm") !== "delete") return { ok: false, message: "Type delete to confirm." };
  await prisma.cycle.deleteMany({ where: { userId: uid } });
  revalidateAll();
  return { ok: true, message: "All of your cycle data has been deleted." };
}
