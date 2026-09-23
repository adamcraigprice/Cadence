import { auth } from "@repo/auth";
import { prisma } from "@repo/db";
import { redirect } from "next/navigation";
import { addDays, formatKey, localTodayKey, toKey } from "@/lib/dates";
import {
  buildPhaseMap,
  predictNextPeriod,
  type CycleData,
  type Phase,
} from "@/lib/phase";
import type { DayLogValues, Flow } from "@/lib/log-options";
import { CalendarView, type DayCell } from "./calendar/calendar-view";
import { logout } from "./login/actions";

export const dynamic = "force-dynamic";

function currentMonthKey(todayKey: string): string {
  return todayKey.slice(0, 7);
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const userId = session.user.id;

  const todayKey = localTodayKey();
  const { m } = await searchParams;
  const monthKey = m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? m : currentMonthKey(todayKey);

  const cycles = await prisma.cycle.findMany({
    where: { userId },
    orderBy: { startDate: "asc" },
    include: { dayLogs: true },
  });

  const cycleData: CycleData[] = cycles.map((c) => ({
    start: toKey(c.startDate),
    end: c.endDate ? toKey(c.endDate) : null,
    flowDays: c.dayLogs
      .filter((l) => l.flowIntensity !== "none")
      .map((l) => toKey(l.date)),
  }));

  const logsByDate = new Map<string, DayLogValues>();
  for (const c of cycles) {
    for (const l of c.dayLogs) {
      logsByDate.set(toKey(l.date), {
        flow: l.flowIntensity as Flow,
        symptoms: l.symptoms,
        mood: l.mood,
        notes: l.notes ?? "",
      });
    }
  }

  // Month grid: Sunday-first weeks covering the whole month.
  const firstOfMonth = `${monthKey}-01`;
  const daysInMonth = new Date(
    Number(monthKey.slice(0, 4)),
    Number(monthKey.slice(5, 7)),
    0,
  ).getDate();
  const startOffset = new Date(`${firstOfMonth}T00:00:00Z`).getUTCDay();
  const gridStart = addDays(firstOfMonth, -startOffset);
  const weeks = Math.ceil((startOffset + daysInMonth) / 7);
  const gridEnd = addDays(gridStart, weeks * 7 - 1);

  const phaseMap = buildPhaseMap(cycleData, gridStart, gridEnd, todayKey);
  const prediction = predictNextPeriod(cycleData);

  const cells: DayCell[] = [];
  for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) {
    const dayPhase = phaseMap.get(d);
    cells.push({
      key: d,
      day: Number(d.slice(8, 10)),
      inMonth: d.slice(0, 7) === monthKey,
      isToday: d === todayKey,
      phase: dayPhase?.phase ?? null,
      predicted: dayPhase?.predicted ?? false,
      log: logsByDate.get(d) ?? null,
    });
  }

  const todayPhase: Phase | null = phaseMap.get(todayKey)?.phase ?? null;
  const prevMonth = addDays(firstOfMonth, -1).slice(0, 7);
  const nextMonth = addDays(gridStart, weeks * 7 + 6).slice(0, 7);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 py-6 lg:max-w-5xl lg:px-8 lg:py-10">
      <header className="mb-4 flex items-center justify-between gap-3 lg:mb-8">
        <div>
          <h1 className="text-xl font-semibold lg:text-2xl">Cycle</h1>
          {todayPhase ? (
            <p className="mt-0.5 text-sm text-(--color-ink-muted)">
              Today:{" "}
              <span className="font-medium capitalize text-(--color-ink)">
                {todayPhase}
              </span>{" "}
              phase
            </p>
          ) : (
            <p className="mt-0.5 text-sm text-(--color-ink-muted)">
              No cycle data yet — tap a day to log your first period.
            </p>
          )}
        </div>
        <form action={logout}>
          <button
            type="submit"
            className="min-h-11 rounded-lg px-3 text-sm text-(--color-ink-muted) active:bg-stone-200"
          >
            Sign out
          </button>
        </form>
      </header>

      <CalendarView
        monthLabel={formatKey(firstOfMonth, { month: "long", year: "numeric" })}
        prevHref={`/?m=${prevMonth}`}
        nextHref={`/?m=${nextMonth}`}
        cells={cells}
        prediction={
          prediction
            ? {
                label: `${formatKey(prediction.rangeStart, {
                  month: "short",
                  day: "numeric",
                })} – ${formatKey(prediction.rangeEnd, {
                  month: "short",
                  day: "numeric",
                })}`,
                basedOn: prediction.basedOn,
              }
            : null
        }
      />
    </div>
  );
}
