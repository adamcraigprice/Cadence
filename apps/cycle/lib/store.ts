// Server-only data access for the signed-in user's cycle data. Every query
// is scoped by userId. Cycles are always rebuilt from the day logs (see
// cycles.ts), so edits, back-fills and imports can't leave them inconsistent.

import { prisma } from "@repo/db";
import { parseKey, toKey } from "./dates";
import { groupIntoCycles, toCycleData, type GroupedCycle, type LogRow } from "./cycles";
import { predictNextPeriod, type CycleData } from "./phase";
import type { Flow } from "./log-options";

export async function loadLogs(userId: string): Promise<LogRow[]> {
  const rows = await prisma.dayLog.findMany({
    where: { cycle: { userId } },
    orderBy: { date: "asc" },
  });
  return rows.map((l) => ({
    date: toKey(l.date),
    flow: l.flowIntensity as Flow,
    symptoms: l.symptoms,
    mood: l.mood,
    notes: l.notes ?? "",
  }));
}

export interface UserData {
  logs: LogRow[];
  cycles: GroupedCycle[];
  data: CycleData[];
  logsByDate: Map<string, LogRow>;
}

export async function loadUserData(userId: string): Promise<UserData> {
  const logs = await loadLogs(userId);
  const { cycles } = groupIntoCycles(logs);
  return {
    logs,
    cycles,
    data: toCycleData(cycles),
    logsByDate: new Map(logs.map((l) => [l.date, l])),
  };
}

/**
 * Replace the user's cycles with ones rebuilt from `logs`, in one
 * transaction. Logs dated before the first period are dropped; the count is
 * returned so callers can say so.
 */
export async function writeLogs(userId: string, logs: LogRow[]): Promise<{ dropped: number }> {
  const { cycles, orphans } = groupIntoCycles(logs);
  const prediction = predictNextPeriod(toCycleData(cycles));

  await prisma.$transaction(
    async (tx) => {
      await tx.cycle.deleteMany({ where: { userId } });
      for (let i = 0; i < cycles.length; i++) {
        const c = cycles[i];
        const isLast = i === cycles.length - 1;
        await tx.cycle.create({
          data: {
            userId,
            startDate: parseKey(c.start),
            endDate: c.end ? parseKey(c.end) : null,
            predictedStartDate: isLast && prediction ? parseKey(prediction.start) : null,
            predictedEndDate: isLast && prediction ? parseKey(prediction.end) : null,
            dayLogs: {
              create: c.logs.map((l) => ({
                date: parseKey(l.date),
                flowIntensity: l.flow,
                symptoms: l.symptoms,
                mood: l.mood,
                notes: l.notes.trim() ? l.notes.trim() : null,
              })),
            },
          },
        });
      }
    },
    { timeout: 30_000, maxWait: 10_000 },
  );
  return { dropped: orphans.length };
}
