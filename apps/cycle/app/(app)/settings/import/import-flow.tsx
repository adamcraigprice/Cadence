"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { importHistory } from "@/app/actions/history";
import { Drop } from "@/components/icons";
import { diffDays, rangeLabel } from "@/lib/dates";
import { parseFloExport, type ParseResult } from "@/lib/flo-import";
import type { Flow } from "@/lib/log-options";
import { flowRank } from "@/lib/phase";

interface Row {
  start: string;
  end: string;
  flows: Record<string, Flow>;
  include: boolean;
}

const input =
  "min-h-11 w-full rounded-xl border border-(--color-line) bg-(--color-sunken) px-3 text-[15px] outline-none focus:border-(--color-ink-muted)";

export function ImportFlow({ today }: { today: string }) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [result, setResult] = useState<ParseResult | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [includeDays, setIncludeDays] = useState(true);
  const [defaultFlow, setDefaultFlow] = useState<Flow>("medium");
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (file.size > 25 * 1024 * 1024) {
      setError("That file is over 25 MB, which is bigger than any Flo export should be.");
      return;
    }
    // Parsed here in the browser; nothing is sent until you confirm.
    const text = await file.text();
    const parsed = parseFloExport(text, file.name, today);
    setFileName(file.name);
    setResult(parsed);
    setRows(parsed.periods.map((p) => ({ ...p, include: true })));
  }

  const chosen = rows.filter((r) => r.include && r.start && r.end && r.end >= r.start);
  const unlabelled = chosen.reduce((n, r) => n + (diffDays(r.end, r.start) + 1 - Object.keys(r.flows).filter((d) => d >= r.start && d <= r.end).length), 0);
  const invalid = rows.some((r) => r.include && (!r.start || !r.end || r.end < r.start || diffDays(r.end, r.start) > 13));

  function confirm() {
    if (!result) return;
    startTransition(async () => {
      const res = await importHistory({
        periods: chosen.map(({ start, end, flows }) => ({ start, end, flows })),
        days: includeDays ? result.days : [],
        defaultFlow,
      });
      if (res.ok) setDone(res.message);
      else setError(res.message);
    });
  }

  if (done) {
    return (
      <section className="animate-rise mt-6 rounded-3xl border border-(--color-line) bg-(--color-card) p-6">
        <h2 className="font-display text-2xl">All set</h2>
        <p className="mt-2 text-(--color-ink-muted)">{done}</p>
        <div className="mt-5 flex gap-2">
          <Link href="/" className="flex min-h-12 flex-1 items-center justify-center rounded-2xl bg-(--color-ink) font-medium text-(--color-on-ink)">
            See today
          </Link>
          <Link href="/insights" className="flex min-h-12 flex-1 items-center justify-center rounded-2xl border border-(--color-line) font-medium">
            Insights
          </Link>
        </div>
      </section>
    );
  }

  if (!result) {
    return (
      <div className="animate-rise mt-4 space-y-4">
        <p className="text-(--color-ink-muted)">
          Flo doesn&apos;t have an export button. Ask for your data through Flo&apos;s in-app support (Contact us), and they&apos;ll email you a JSON file. Upload it here.
        </p>
        <label className="flex min-h-48 cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-(--color-line) bg-(--color-card) p-6 text-center active:bg-(--color-sunken)">
          <span className="font-display text-xl">Choose a file</span>
          <span className="text-sm text-(--color-ink-muted)">JSON from Flo, or a CSV with dates and flow</span>
          <input type="file" accept=".json,.csv,.txt,application/json,text/csv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        <p className="text-xs leading-relaxed text-(--color-ink-faint)">
          The file is read on this device. Nothing is uploaded until you&apos;ve checked the preview and tapped Import. Days you&apos;ve already logged in Cadence are never overwritten.
        </p>
        {error && <p className="text-sm text-(--color-phase-menstrual)">{error}</p>}
      </div>
    );
  }

  return (
    <div className="animate-rise mt-4 space-y-4">
      <section className="rounded-3xl border border-(--color-line) bg-(--color-card) p-5">
        <p className="text-sm text-(--color-ink-muted)">{fileName}</p>
        <p className="font-display mt-1 text-2xl">
          {rows.length} period{rows.length === 1 ? "" : "s"}, {result.days.length} other day{result.days.length === 1 ? "" : "s"}
        </p>
        {result.warnings.map((w) => (
          <p key={w} className="mt-2 text-sm text-(--color-phase-luteal)">
            {w}
          </p>
        ))}
        {result.unrecognized.length > 0 && (
          <p className="mt-2 text-sm text-(--color-ink-muted)">
            Skipped values Cadence doesn&apos;t recognise: {result.unrecognized.slice(0, 8).join(", ")}
            {result.unrecognized.length > 8 ? "…" : ""}
          </p>
        )}
      </section>

      {rows.length > 0 && (
        <section className="rounded-3xl border border-(--color-line) bg-(--color-card)">
          <div className="flex items-center justify-between px-5 pt-4 pb-2">
            <h2 className="font-medium">Periods found</h2>
            <span className="text-xs text-(--color-ink-muted)">Fix any dates that look wrong</span>
          </div>
          <ul className="divide-y divide-(--color-line)">
            {rows.map((r, i) => {
              const len = r.start && r.end ? diffDays(r.end, r.start) + 1 : 0;
              const bad = r.include && (len < 1 || len > 14);
              return (
                <li key={i} className={`px-5 py-3 ${r.include ? "" : "opacity-45"}`}>
                  <div className="flex items-center justify-between gap-3">
                    <label className="flex min-h-11 items-center gap-3">
                      <input
                        type="checkbox"
                        checked={r.include}
                        onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, include: e.target.checked } : x)))}
                        className="h-5 w-5 accent-(--color-ink)"
                      />
                      <span className="font-medium">{r.start && r.end && r.end >= r.start ? rangeLabel(r.start, r.end) : "Check dates"}</span>
                    </label>
                    <span className="flex items-end gap-0.5" aria-label="Flow from the file">
                      {len > 0 &&
                        len <= 14 &&
                        Array.from({ length: len }, (_, k) => {
                          const d = new Date(`${r.start}T00:00:00Z`);
                          d.setUTCDate(d.getUTCDate() + k);
                          const f = r.flows[d.toISOString().slice(0, 10)];
                          return <Drop key={k} level={f ? flowRank(f) : 0} className={f ? "h-4 w-3 text-(--color-phase-menstrual)" : "h-4 w-3 text-(--color-ink-faint)"} />;
                        })}
                    </span>
                  </div>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      aria-label="First day"
                      value={r.start}
                      max={today}
                      onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))}
                      className={input}
                    />
                    <input
                      type="date"
                      aria-label="Last day"
                      value={r.end}
                      max={today}
                      onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))}
                      className={input}
                    />
                  </div>
                  {bad && <p className="mt-1 text-xs text-(--color-phase-menstrual)">A period needs to be 1 to 14 days.</p>}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {unlabelled > 0 && (
        <section className="rounded-3xl border border-(--color-line) bg-(--color-card) p-5">
          <h2 className="font-medium">
            {unlabelled} day{unlabelled === 1 ? "" : "s"} without a flow level
          </h2>
          <p className="mt-1 text-sm text-(--color-ink-muted)">
            The file marks these as period days but doesn&apos;t say how heavy. Pick what to mark them as. You can change any day later.
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {(["light", "medium", "heavy"] as const).map((f, k) => (
              <button
                key={f}
                type="button"
                onClick={() => setDefaultFlow(f)}
                aria-pressed={defaultFlow === f}
                className={`flex min-h-12 items-center justify-center gap-2 rounded-2xl border text-sm capitalize ${
                  defaultFlow === f ? "border-(--color-phase-menstrual) bg-(--color-phase-menstrual-soft)" : "border-(--color-line)"
                }`}
              >
                <Drop level={k + 2} className="text-(--color-phase-menstrual)" />
                {f}
              </button>
            ))}
          </div>
        </section>
      )}

      {result.days.length > 0 && (
        <label className="flex min-h-14 items-center gap-3 rounded-3xl border border-(--color-line) bg-(--color-card) px-5">
          <input type="checkbox" checked={includeDays} onChange={(e) => setIncludeDays(e.target.checked)} className="h-5 w-5 accent-(--color-ink)" />
          <span className="text-sm">
            Also import symptoms and moods from {result.days.length} day{result.days.length === 1 ? "" : "s"}
          </span>
        </label>
      )}

      {error && <p className="text-sm text-(--color-phase-menstrual)">{error}</p>}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            setResult(null);
            setRows([]);
          }}
          className="min-h-12 rounded-2xl border border-(--color-line) px-5 text-sm font-medium"
        >
          Start over
        </button>
        <button
          type="button"
          disabled={pending || invalid || (chosen.length === 0 && !(includeDays && result.days.length))}
          onClick={confirm}
          className="min-h-12 flex-1 rounded-2xl bg-(--color-ink) px-5 font-medium text-(--color-on-ink) active:opacity-80 disabled:opacity-40"
        >
          {pending ? "Importing…" : `Import ${chosen.length} period${chosen.length === 1 ? "" : "s"}`}
        </button>
      </div>
    </div>
  );
}
