"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@repo/db";
import { auth } from "@repo/auth";
import { addDays, parseKey, toKey } from "@/lib/dates";
import { predictNextPeriod, type CycleData } from "@/lib/phase";
import { FLOW_LEVELS, type DayLogInput } from "@/lib/log-options";

// If a flow day is logged up to this many days before an existing cycle's
// start, treat it as that period starting earlier rather than a new cycle.
const START_ADJUST_WINDOW = 5;

export interface SaveResult {
  ok: boolean;
  error?: string;
}

function cleanList(values: unknown, max = 12): string[] {
  if (!Array.isArray(values)) return [];
  return values
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, max);
}

export async function saveDayLog(input: DayLogInput): Promise<SaveResult> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { ok: false, error: "Not signed in." };

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    return { ok: false, error: "Invalid date." };
  }
  if (!FLOW_LEVELS.includes(input.flow)) {
    return { ok: false, error: "Invalid flow value." };
  }
  const date = parseKey(input.date);
  const symptoms = cleanList(input.symptoms);
  const mood = cleanList(input.mood);
  const notes = typeof input.notes === "string" ? input.notes.trim().slice(0, 2000) : "";

  const hasFlow = input.flow !== "none";
  const hasContent = hasFlow || symptoms.length > 0 || mood.length > 0 || notes.length > 0;

  let cycle = await prisma.cycle.findFirst({
    where: {
      userId,
      startDate: { lte: date },
      OR: [{ endDate: null }, { endDate: { gte: date } }],
    },
    orderBy: { startDate: "desc" },
  });

  if (!cycle) {
    if (!hasContent) return { ok: true };
    if (!hasFlow) {
      return {
        ok: false,
        error:
          "This day isn't inside a tracked cycle yet — log a flow day first to start one.",
      };
    }

    const next = await prisma.cycle.findFirst({
      where: { userId, startDate: { gt: date } },
      orderBy: { startDate: "asc" },
    });
    const prev = await prisma.cycle.findFirst({
      where: { userId, startDate: { lt: date } },
      orderBy: { startDate: "desc" },
    });
    const dayBefore = parseKey(addDays(input.date, -1));

    if (
      next &&
      (parseKey(toKey(next.startDate)).getTime() - date.getTime()) / 86_400_000 <=
        START_ADJUST_WINDOW
    ) {
      // The period actually started a little earlier than recorded.
      cycle = await prisma.cycle.update({
        where: { id: next.id },
        data: { startDate: date },
      });
      if (prev && prev.endDate && prev.endDate >= date) {
        await prisma.cycle.update({
          where: { id: prev.id },
          data: { endDate: dayBefore },
        });
      }
    } else {
      cycle = await prisma.cycle.create({
        data: {
          userId,
          startDate: date,
          endDate: next
            ? parseKey(addDays(toKey(next.startDate), -1))
            : null,
        },
      });
      if (prev && !prev.endDate) {
        await prisma.cycle.update({
          where: { id: prev.id },
          data: { endDate: dayBefore },
        });
      }
    }
  }

  if (!hasContent) {
    await prisma.dayLog.deleteMany({ where: { cycleId: cycle.id, date } });
  } else {
    await prisma.dayLog.upsert({
      where: { cycleId_date: { cycleId: cycle.id, date } },
      update: { flowIntensity: input.flow, symptoms, mood, notes: notes || null },
      create: {
        cycleId: cycle.id,
        date,
        flowIntensity: input.flow,
        symptoms,
        mood,
        notes: notes || null,
      },
    });
  }

  await refreshPrediction(userId);
  revalidatePath("/");
  return { ok: true };
}

// Recompute the next-period prediction after every change and store it on the
// latest cycle (display always recomputes live; this keeps the columns fresh
// for future features/exports).
async function refreshPrediction(userId: string) {
  const cycles = await prisma.cycle.findMany({
    where: { userId },
    orderBy: { startDate: "asc" },
    include: { dayLogs: { select: { date: true, flowIntensity: true } } },
  });
  if (cycles.length === 0) return;
  const data: CycleData[] = cycles.map((c) => ({
    start: toKey(c.startDate),
    end: c.endDate ? toKey(c.endDate) : null,
    flowDays: c.dayLogs
      .filter((l) => l.flowIntensity !== "none")
      .map((l) => toKey(l.date)),
  }));
  const prediction = predictNextPeriod(data);
  if (!prediction) return;
  const latest = cycles[cycles.length - 1];
  await prisma.cycle.update({
    where: { id: latest.id },
    data: {
      predictedStartDate: parseKey(prediction.start),
      predictedEndDate: parseKey(prediction.end),
    },
  });
}
