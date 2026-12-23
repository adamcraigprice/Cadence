import Link from "next/link";
import { CycleRing, type RingDay } from "@/components/cycle-ring";
import { Drop, PlusIcon } from "@/components/icons";
import { LogButton } from "@/components/log-button";
import { Mark } from "@/components/nav";
import { getContext } from "@/lib/context";
import { addDays, diffDays, formatKey, rangeLabel } from "@/lib/dates";
import { FLOW_LABEL } from "@/lib/log-options";
import { buildPhaseMap, flowRank, todaySummary } from "@/lib/phase";
import { PHASE_LINE, PHASE_NAME, PHASE_SOFT_VAR, PHASE_VAR } from "@/lib/phase-copy";

export const dynamic = "force-dynamic";
export const metadata = { title: "Today" };

function greeting(name: string) {
  const first = name.split(" ")[0];
  return first ? `Hi, ${first}` : "Hi";
}

function untilLabel(today: string, a: string, b: string): string {
  const from = diffDays(a, today);
  const to = diffDays(b, today);
  if (to < 0) return "Any day now";
  if (from <= 0) return to === 0 ? "Likely today" : "Could start any day";
  if (from === to) return `In ${from} day${from === 1 ? "" : "s"}`;
  return `In ${from}–${to} days`;
}

export default async function TodayPage() {
  const { name, today, data, logsByDate } = await getContext();
  const summary = todaySummary(data, today);
  const todayLog = logsByDate.get(today) ?? null;
  const dateLine = formatKey(today, { weekday: "long", month: "long", day: "numeric" });

  const header = (
    <header className="animate-rise flex items-center justify-between">
      <div>
        <p className="text-sm text-(--color-ink-muted)">{dateLine}</p>
        <h1 className="font-display mt-0.5 text-3xl">{greeting(name)}</h1>
      </div>
      <span className="lg:hidden">
        <Mark size={30} />
      </span>
    </header>
  );

  if (!summary) {
    return (
      <div className="space-y-8">
        {header}
        <section className="animate-rise rounded-[28px] border border-(--color-line) bg-(--color-card) p-6 text-center lg:mx-auto lg:max-w-lg">
          <div className="mx-auto w-44 opacity-80">
            <CycleRing days={Array.from({ length: 28 }, () => ({ phase: "follicular" as const, predicted: true }))} todayIndex={0}>
              <span className="font-display text-xl">Day one</span>
            </CycleRing>
          </div>
          <h2 className="font-display mt-4 text-2xl">Start with your last period</h2>
          <p className="mt-2 text-sm leading-relaxed text-(--color-ink-muted)">
            Log the first day of a period and Cadence will start drawing your cycle. The more cycles it sees, the better its estimates get.
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <LogButton
              dateKey={today}
              initial={todayLog}
              className="min-h-12 rounded-2xl bg-(--color-ink) px-5 font-medium text-(--color-on-ink) active:opacity-80"
            >
              Log today
            </LogButton>
            <Link href="/settings#past" className="flex min-h-12 items-center justify-center rounded-2xl border border-(--color-line) text-sm font-medium">
              Add past periods
            </Link>
            <Link href="/settings/import" className="flex min-h-12 items-center justify-center rounded-2xl text-sm font-medium text-(--color-ink-muted)">
              Import from Flo
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const lastStart = data[data.length - 1].start;
  const ringLength = Math.max(summary.cycleLength, summary.cycleDay);
  const ringEnd = addDays(lastStart, ringLength - 1);
  const phaseMap = buildPhaseMap(data, lastStart, ringEnd, today);
  const ringDays: RingDay[] = Array.from({ length: ringLength }, (_, i) => {
    const p = phaseMap.get(addDays(lastStart, i));
    return { phase: p?.phase ?? "luteal", predicted: p?.predicted ?? true };
  });

  const { prediction, fertile, phase } = summary;
  const centerLabel = summary.periodDay ? `Period day ${summary.periodDay}` : PHASE_NAME[phase];
  const context = `Cycle day ${summary.cycleDay} · ${PHASE_NAME[phase]}`;
  const logged = todayLog && (todayLog.flow !== "none" || todayLog.symptoms.length || todayLog.mood.length || todayLog.notes);
  const fertileNow = today >= fertile.start && today <= fertile.end;

  return (
    <div className="space-y-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-10 lg:space-y-0">
      <div className="space-y-6">
        {header}
        <section className="animate-rise" style={{ animationDelay: "60ms" }}>
          <CycleRing days={ringDays} todayIndex={summary.cycleDay - 1}>
            <span className="text-xs font-semibold tracking-[0.18em] text-(--color-ink-muted) uppercase">Cycle day</span>
            <span className="font-display text-[76px] leading-none">{summary.cycleDay}</span>
            <span
              className="mt-2 rounded-full px-3 py-1 text-sm font-medium"
              style={{ background: PHASE_SOFT_VAR[phase], color: PHASE_VAR[phase] }}
            >
              {centerLabel}
            </span>
          </CycleRing>
          <p className="mx-auto mt-4 max-w-xs text-center text-sm leading-relaxed text-(--color-ink-muted)">{PHASE_LINE[phase]}</p>
        </section>

        <section className="animate-rise" style={{ animationDelay: "120ms" }}>
          <LogButton
            dateKey={today}
            initial={todayLog}
            context={context}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-(--color-ink) px-5 text-base font-medium text-(--color-on-ink) shadow-sm active:opacity-80"
          >
            {logged ? "Edit today" : (
              <>
                <PlusIcon className="h-5 w-5" /> Log today
              </>
            )}
          </LogButton>
          {logged && (
            <div className="mt-3 flex flex-wrap justify-center gap-1.5 text-sm">
              {todayLog.flow !== "none" && (
                <span className="flex items-center gap-1 rounded-full bg-(--color-phase-menstrual-soft) px-3 py-1">
                  <Drop level={flowRank(todayLog.flow)} className="h-3.5 w-3 text-(--color-phase-menstrual)" />
                  {FLOW_LABEL[todayLog.flow]}
                </span>
              )}
              {[...todayLog.symptoms, ...todayLog.mood].map((s) => (
                <span key={s} className="rounded-full bg-(--color-sunken) px-3 py-1 text-(--color-ink-muted) first-letter:uppercase">
                  {s}
                </span>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="space-y-3 lg:pt-20">
        {summary.daysLate > 0 && (
          <section className="animate-rise rounded-3xl border border-(--color-line) bg-(--color-card) p-5">
            <p className="font-medium">
              {summary.daysLate} day{summary.daysLate === 1 ? "" : "s"} past the usual range
            </p>
            <p className="mt-1 text-sm leading-relaxed text-(--color-ink-muted)">
              Cycles shift with stress, travel, sleep and plenty else. When your period starts, log it and the estimates catch up.
            </p>
          </section>
        )}

        <section className="animate-rise rounded-3xl border border-(--color-line) bg-(--color-card) p-5" style={{ animationDelay: "160ms" }}>
          <p className="text-xs font-semibold tracking-wide text-(--color-ink-muted) uppercase">Next period</p>
          <p className="font-display mt-1.5 text-3xl">{untilLabel(today, prediction.rangeStart, prediction.rangeEnd)}</p>
          <p className="mt-1 text-sm text-(--color-ink-muted)">
            Likely {rangeLabel(prediction.rangeStart, prediction.rangeEnd)}
          </p>
          <div className="mt-4 flex items-end gap-2" aria-label="Expected flow by day">
            {summary.expectedFlow.map((f, i) => (
              <div key={i} className="flex flex-col items-center gap-1">
                <Drop
                  level={flowRank(f)}
                  className={f ? "text-(--color-phase-menstrual)" : "text-(--color-ink-faint)"}
                />
                <span className="text-[10px] text-(--color-ink-faint)">{i + 1}</span>
              </div>
            ))}
            <span className="ml-1 pb-4 text-xs text-(--color-ink-muted)">expected flow</span>
          </div>
        </section>

        <section className="animate-rise rounded-3xl border border-(--color-line) bg-(--color-card) p-5" style={{ animationDelay: "200ms" }}>
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold tracking-wide text-(--color-ink-muted) uppercase">Fertile window</p>
            {fertileNow && (
              <span className="rounded-full bg-(--color-phase-ovulation-soft) px-2.5 py-0.5 text-xs font-medium text-(--color-phase-ovulation)">
                Now
              </span>
            )}
          </div>
          <p className="font-display mt-1.5 text-2xl">{rangeLabel(fertile.start, fertile.end)}</p>
          <p className="mt-1 text-sm text-(--color-ink-muted)">
            Ovulation around {formatKey(fertile.peak, { weekday: "short", month: "short", day: "numeric" })}
          </p>
        </section>

        <p className="px-1 pt-1 text-xs leading-relaxed text-(--color-ink-faint)">
          {prediction.basedOn >= 2
            ? `Estimates from your last ${prediction.basedOn} cycles. Real cycles vary, so treat these as ranges, not dates. Not for contraception.`
            : "Rough estimates until Cadence has seen a couple of full cycles. Not for contraception."}
        </p>
      </div>
    </div>
  );
}
