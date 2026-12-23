import { getContext } from "@/lib/context";
import { addDays, diffDays, formatKey } from "@/lib/dates";
import { buildPhaseMap, predictNextPeriod } from "@/lib/phase";
import { PHASE_NAME } from "@/lib/phase-copy";
import { CalendarView, type DayCell } from "./calendar-view";

export const dynamic = "force-dynamic";
export const metadata = { title: "Calendar" };

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ m?: string; d?: string }> }) {
  const { today, data, logsByDate } = await getContext();
  const { m, d: dayParam } = await searchParams;
  // ?d=YYYY-MM-DD opens that day's editor (and its month).
  const openDay = dayParam && /^\d{4}-\d{2}-\d{2}$/.test(dayParam) && dayParam <= today ? dayParam : null;
  const monthKey = openDay ? openDay.slice(0, 7) : m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? m : today.slice(0, 7);

  // Monday-first weeks covering the whole month.
  const firstOfMonth = `${monthKey}-01`;
  const daysInMonth = new Date(Date.UTC(Number(monthKey.slice(0, 4)), Number(monthKey.slice(5, 7)), 0)).getUTCDate();
  const startOffset = (new Date(`${firstOfMonth}T00:00:00Z`).getUTCDay() + 6) % 7;
  const gridStart = addDays(firstOfMonth, -startOffset);
  const weeks = Math.ceil((startOffset + daysInMonth) / 7);
  const gridEnd = addDays(gridStart, weeks * 7 - 1);

  const phaseMap = buildPhaseMap(data, gridStart, gridEnd, today);
  const starts = data.map((c) => c.start);

  const cells: DayCell[] = [];
  for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) {
    const p = phaseMap.get(d);
    const log = logsByDate.get(d) ?? null;
    const cycleStart = [...starts].reverse().find((s) => s <= d);
    cells.push({
      key: d,
      day: Number(d.slice(8, 10)),
      inMonth: d.slice(0, 7) === monthKey,
      isToday: d === today,
      future: d > today,
      phase: p?.phase ?? null,
      predicted: p?.predicted ?? false,
      log: log ? { flow: log.flow, symptoms: log.symptoms, mood: log.mood, notes: log.notes } : null,
      context:
        p && cycleStart && d <= today
          ? `Cycle day ${diffDays(d, cycleStart) + 1} · ${PHASE_NAME[p.phase]}`
          : undefined,
    });
  }

  const prediction = predictNextPeriod(data);
  const prevMonth = addDays(firstOfMonth, -1).slice(0, 7);
  const nextMonth = addDays(firstOfMonth, 32).slice(0, 7);
  const periodDaysThisMonth = cells.filter((c) => c.inMonth && c.phase === "menstrual" && !c.predicted).length;
  const loggedThisMonth = cells.filter((c) => c.inMonth && c.log).length;

  return (
    <CalendarView
      monthLabel={formatKey(firstOfMonth, { month: "long" })}
      yearLabel={monthKey.slice(0, 4)}
      prevHref={`/calendar?m=${prevMonth}`}
      nextHref={`/calendar?m=${nextMonth}`}
      todayHref={monthKey === today.slice(0, 7) ? null : "/calendar"}
      cells={cells}
      stats={{ periodDays: periodDaysThisMonth, logged: loggedThisMonth }}
      hasData={data.length > 0}
      predictionBasedOn={prediction?.basedOn ?? 0}
      initialDay={openDay}
    />
  );
}
