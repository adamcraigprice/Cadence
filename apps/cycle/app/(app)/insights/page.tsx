import Link from "next/link";
import { deleteCycle } from "@/app/actions/history";
import { getContext } from "@/lib/context";
import { addDays, formatKey, rangeLabel } from "@/lib/dates";
import { buildPhaseMap, cycleStats, type Phase } from "@/lib/phase";
import { PHASE_NAME, PHASE_SOFT_VAR, PHASE_VAR } from "@/lib/phase-copy";

export const dynamic = "force-dynamic";
export const metadata = { title: "Insights" };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const fmt = (n: number | null) => (n === null ? "–" : Number.isInteger(n) ? String(n) : n.toFixed(1));

export default async function InsightsPage() {
  const { today, data, logs } = await getContext();
  const stats = cycleStats(data);

  if (data.length === 0) {
    return (
      <div className="animate-rise space-y-3">
        <h1 className="font-display text-4xl">Insights</h1>
        <p className="text-(--color-ink-muted)">
          Once you&apos;ve logged a couple of cycles, this is where averages, trends and patterns show up.
        </p>
        <Link href="/settings/import" className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4">
          Import history from Flo
        </Link>
      </div>
    );
  }

  // Which phase each logged symptom or mood shows up in most.
  const phaseMap = buildPhaseMap(data, data[0].start, today, today);
  const tally = new Map<string, { n: number; phases: Map<Phase, number>; kind: "symptom" | "mood" }>();
  for (const l of logs) {
    const phase = phaseMap.get(l.date)?.phase;
    if (!phase) continue;
    for (const [kind, list] of [["symptom", l.symptoms], ["mood", l.mood]] as const) {
      for (const s of list) {
        const t = tally.get(s) ?? { n: 0, phases: new Map(), kind };
        t.n++;
        t.phases.set(phase, (t.phases.get(phase) ?? 0) + 1);
        tally.set(s, t);
      }
    }
  }
  const patterns = [...tally.entries()]
    .map(([name, t]) => {
      const [topPhase, topN] = [...t.phases.entries()].sort((a, b) => b[1] - a[1])[0];
      return { name, n: t.n, kind: t.kind, phase: topPhase, share: topN / t.n };
    })
    .sort((a, b) => b.n - a.n)
    .slice(0, 6);

  const recent = stats.cycles.slice(-8);
  const maxLen = Math.max(35, ...recent.map((c) => c.length ?? 0));
  const avg = stats.averageLength;
  const variation = stats.shortest !== null && stats.longest !== null ? stats.longest - stats.shortest : null;
  const history = [...stats.cycles].reverse();

  return (
    <div className="space-y-8">
      <header className="animate-rise">
        <h1 className="font-display text-4xl">Insights</h1>
        <p className="mt-1 text-sm text-(--color-ink-muted)">
          From {plural(stats.completed, "complete cycle")}{stats.completed > 6 ? ", averaging the last six" : ""}.
        </p>
      </header>

      <section className="animate-rise grid grid-cols-3 gap-3" style={{ animationDelay: "60ms" }}>
        {[
          { v: fmt(stats.averageLength), u: "days", l: "Average cycle" },
          { v: fmt(stats.averagePeriod), u: "days", l: "Average period" },
          { v: variation === null ? "–" : `±${Math.ceil(variation / 2)}`, u: "days", l: "Variation" },
        ].map((t) => (
          <div key={t.l} className="rounded-3xl border border-(--color-line) bg-(--color-card) p-4">
            <p className="font-display text-3xl leading-none">
              {t.v}
              <span className="ml-1 font-sans text-xs text-(--color-ink-faint)">{t.v === "–" ? "" : t.u}</span>
            </p>
            <p className="mt-2 text-xs text-(--color-ink-muted)">{t.l}</p>
          </div>
        ))}
      </section>

      <div className="space-y-8 lg:grid lg:grid-cols-2 lg:gap-8 lg:space-y-0">
        <section className="animate-rise rounded-3xl border border-(--color-line) bg-(--color-card) p-5" style={{ animationDelay: "120ms" }}>
          <h2 className="font-medium">Cycle length</h2>
          <p className="text-sm text-(--color-ink-muted)">Period in colour, the rest of the cycle in grey.</p>
          <div className="relative mt-5 space-y-2.5">
            {avg !== null && (
              <div
                className="pointer-events-none absolute inset-y-0 border-l border-dashed border-(--color-ink-faint)"
                style={{ left: `calc(4.5rem + (100% - 7rem) * ${avg / maxLen})` }}
                aria-hidden
              />
            )}
            {recent.map((c) => {
              const len = c.length ?? 0;
              const isOpen = c.length === null;
              return (
                <div key={c.start} className="flex items-center gap-2 text-xs">
                  <span className="w-16 shrink-0 text-(--color-ink-muted)">{formatKey(c.start, { month: "short", day: "numeric" })}</span>
                  <div className="h-4 flex-1 overflow-hidden rounded-full bg-(--color-sunken)">
                    {isOpen ? (
                      <div className="h-full rounded-full" style={{ width: `${(c.periodLength / maxLen) * 100}%`, background: PHASE_VAR.menstrual }} />
                    ) : (
                      <div className="flex h-full rounded-full" style={{ width: `${(len / maxLen) * 100}%`, background: "var(--color-line)" }}>
                        <div className="h-full rounded-full" style={{ width: `${(c.periodLength / len) * 100}%`, background: PHASE_VAR.menstrual }} />
                      </div>
                    )}
                  </div>
                  <span className="w-10 shrink-0 text-right font-medium tabular-nums">{isOpen ? "now" : len}</span>
                </div>
              );
            })}
          </div>
          {avg !== null && <p className="mt-4 text-xs text-(--color-ink-faint)">Dashed line: your average, {fmt(avg)} days.</p>}
        </section>

        <section className="animate-rise rounded-3xl border border-(--color-line) bg-(--color-card) p-5" style={{ animationDelay: "160ms" }}>
          <h2 className="font-medium">Patterns</h2>
          <p className="text-sm text-(--color-ink-muted)">What you log most, and when it tends to show up.</p>
          {patterns.length === 0 ? (
            <p className="mt-5 text-sm text-(--color-ink-faint)">Log symptoms or moods and patterns will appear here.</p>
          ) : (
            <ul className="mt-4 divide-y divide-(--color-line)">
              {patterns.map((p) => (
                <li key={p.name} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium capitalize">{p.name}</p>
                    <p className="text-xs text-(--color-ink-muted)">
                      {plural(p.n, "day")} · {p.share >= 0.5 ? `mostly ${PHASE_NAME[p.phase].toLowerCase()}` : "spread across the cycle"}
                    </p>
                  </div>
                  <span className="rounded-full px-2.5 py-1 text-xs font-medium" style={{ background: PHASE_SOFT_VAR[p.phase], color: PHASE_VAR[p.phase] }}>
                    {PHASE_NAME[p.phase]}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="animate-rise" style={{ animationDelay: "200ms" }}>
        <h2 className="font-medium">History</h2>
        <ul className="mt-3 divide-y divide-(--color-line) overflow-hidden rounded-3xl border border-(--color-line) bg-(--color-card)">
          {history.map((c) => {
            const end = c.length ? addDays(c.start, c.length - 1) : null;
            return (
              <li key={c.start}>
                <details className="group">
                  <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
                    <div>
                      <p className="font-medium">{end ? rangeLabel(c.start, end) : `${formatKey(c.start, { month: "short", day: "numeric" })} – now`}</p>
                      <p className="text-xs text-(--color-ink-muted)">
                        {c.periodLength > 0 ? `${plural(c.periodLength, "period day")}` : "no period days logged"}
                      </p>
                    </div>
                    <span className="font-display text-xl tabular-nums">
                      {c.length ?? "–"}
                      <span className="ml-1 font-sans text-xs text-(--color-ink-faint)">{c.length ? "days" : ""}</span>
                    </span>
                  </summary>
                  <div className="flex items-center justify-between gap-3 border-t border-(--color-line) bg-(--color-sunken) px-5 py-3">
                    <Link href={`/calendar?m=${c.start.slice(0, 7)}`} className="text-sm font-medium underline underline-offset-4">
                      Open in calendar
                    </Link>
                    <form action={deleteCycle}>
                      <input type="hidden" name="start" value={c.start} />
                      <button type="submit" className="min-h-11 rounded-full px-3 text-sm font-medium text-(--color-phase-menstrual)">
                        Delete cycle
                      </button>
                    </form>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
