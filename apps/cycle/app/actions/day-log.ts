"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@repo/auth";
import { addDays } from "@/lib/dates";
import { groupIntoCycles, hasContent, type LogRow } from "@/lib/cycles";
import { FLOW_LEVELS, type DayLogInput } from "@/lib/log-options";
import { loadLogs, writeLogs } from "@/lib/store";

export interface SaveResult {
  ok: boolean;
  error?: string;
}

function cleanList(values: unknown, max = 12): string[] {
  if (!Array.isArray(values)) return [];
  return [
    ...new Set(
      values
        .filter((v): v is string => typeof v === "string")
        .map((v) => v.trim().toLowerCase().slice(0, 40))
        .filter(Boolean),
    ),
  ].slice(0, max);
}

const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

function revalidateAll() {
  for (const p of ["/", "/calendar", "/insights", "/settings"]) revalidatePath(p);
}

export async function saveDayLog(input: DayLogInput): Promise<SaveResult> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { ok: false, error: "Not signed in." };

  if (typeof input?.date !== "string" || !DATE_RE.test(input.date)) {
    return { ok: false, error: "Invalid date." };
  }
  if (!FLOW_LEVELS.includes(input.flow)) {
    return { ok: false, error: "Invalid flow value." };
  }
  // Allow logging up to a day ahead (time zones), never further.
  if (input.date > addDays(new Date().toISOString().slice(0, 10), 1)) {
    return { ok: false, error: "That day hasn't happened yet." };
  }

  const entry: LogRow = {
    date: input.date,
    flow: input.flow,
    symptoms: cleanList(input.symptoms),
    mood: cleanList(input.mood),
    notes: typeof input.notes === "string" ? input.notes.trim().slice(0, 2000) : "",
  };

  const logs = (await loadLogs(userId)).filter((l) => l.date !== entry.date);
  if (hasContent(entry)) logs.push(entry);

  const { orphans } = groupIntoCycles(logs);
  if (hasContent(entry) && orphans.some((o) => o.date === entry.date)) {
    return {
      ok: false,
      error: "This day comes before your first logged period. Log a period day first, or add past periods in Settings.",
    };
  }

  await writeLogs(userId, logs);
  revalidateAll();
  return { ok: true };
}

