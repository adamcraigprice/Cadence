"use client";

import { useState } from "react";
import Link from "next/link";
import { DayEditor } from "@/components/day-editor";
import { ChevronLeft, ChevronRight } from "@/components/icons";
import { Sheet } from "@/components/sheet";
import type { DayLogValues } from "@/lib/log-options";
import type { Phase } from "@/lib/phase";
import { PHASE_NAME, PHASE_SOFT_VAR, PHASE_VAR } from "@/lib/phase-copy";

export interface DayCell {
  key: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  future: boolean;
  phase: Phase | null;
  predicted: boolean;
  log: DayLogValues | null;
  context?: string;
}

interface Props {
  monthLabel: string;
  yearLabel: string;
  prevHref: string;
  nextHref: string;
  todayHref: string | null;
  cells: DayCell[];
  stats: { periodDays: number; logged: number };
  hasData: boolean;
  predictionBasedOn: number;
  /** Day to open on load, from a ?d= link. */
  initialDay?: string | null;
}

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const PHASES: Phase[] = ["menstrual", "follicular", "ovulation", "luteal"];

function cellStyle(cell: DayCell): React.CSSProperties {
  if (!cell.phase) return {};
  const bleeding = cell.log && ["light", "medium", "heavy"].includes(cell.log.flow);
  if (bleeding) return { background: PHASE_VAR.menstrual, color: "var(--color-on-ink)" };
  if (cell.predicted) {
    if (cell.phase === "menstrual") {
      return { border: `1.5px dashed ${PHASE_VAR.menstrual}`, color: PHASE_VAR.menstrual };
    }
    return {};
  }
  return { background: PHASE_SOFT_VAR[cell.phase] };
}

export function CalendarView(props: Props) {
  const { cells } = props;
  const [selectedKey, setSelectedKey] = useState<string | null>(props.initialDay ?? null);
  const selected = cells.find((c) => c.key === selectedKey) ?? null;

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:items-start lg:gap-12">
      <section className="animate-rise">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-sm text-(--color-ink-muted)">{props.yearLabel}</p>
            <h1 className="font-display text-4xl">{props.monthLabel}</h1>
          </div>
          <div className="flex items-center gap-1">
            {props.todayHref && (
              <Link href={props.todayHref} className="mr-1 rounded-full px-3 py-2 text-sm font-medium text-(--color-ink-muted)">
                Today
              </Link>
            )}
            <Link href={props.prevHref} aria-label="Previous month" className="flex h-11 w-11 items-center justify-center rounded-full border border-(--color-line) active:bg-(--color-sunken)">
              <ChevronLeft className="h-5 w-5" />
            </Link>
            <Link href={props.nextHref} aria-label="Next month" className="flex h-11 w-11 items-center justify-center rounded-full border border-(--color-line) active:bg-(--color-sunken)">
              <ChevronRight className="h-5 w-5" />
            </Link>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-7 text-center text-xs font-medium text-(--color-ink-faint)">
          {WEEKDAYS.map((d, i) => (
            <div key={i} className="pb-2">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((cell) => {
            const extras = cell.log && (cell.log.symptoms.length > 0 || cell.log.mood.length > 0 || cell.log.notes.length > 0);
            const spotting = cell.log?.flow === "spotting";
            const label = `${cell.key}${cell.phase ? `, ${PHASE_NAME[cell.phase]}${cell.predicted ? " (expected)" : ""}` : ""}${cell.log ? ", logged" : ""}`;
            return (
              <button
                key={cell.key}
                type="button"
                disabled={cell.future}
                onClick={() => setSelectedKey(cell.key)}
                aria-label={label}
                style={cellStyle(cell)}
                className={[
                  "relative flex aspect-square min-h-11 flex-col items-center justify-center rounded-2xl text-[15px] transition-transform active:scale-95 disabled:active:scale-100",
                  cell.inMonth ? "" : "opacity-30",
                  cell.isToday ? "font-bold ring-2 ring-(--color-ink) ring-offset-2 ring-offset-(--color-surface)" : "",
                  !cell.phase ? "text-(--color-ink-muted)" : "",
                ].join(" ")}
              >
                <span>{cell.day}</span>
                <span className="absolute bottom-[5px] flex gap-[3px]">
                  {cell.predicted && cell.phase && cell.phase !== "menstrual" && (
                    <i className="h-[5px] w-[5px] rounded-full opacity-70" style={{ background: PHASE_VAR[cell.phase] }} />
                  )}
                  {spotting && <i className="h-[5px] w-[5px] rounded-full" style={{ background: PHASE_VAR.menstrual }} />}
                  {extras && <i className="h-[5px] w-[5px] rounded-full bg-current opacity-60" />}
                </span>
              </button>
            );
          })}
        </div>

        <ul className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-xs text-(--color-ink-muted)">
          <li className="flex items-center gap-1.5">
            <i className="h-3 w-3 rounded" style={{ background: PHASE_VAR.menstrual }} /> Period
          </li>
          {PHASES.slice(1).map((p) => (
            <li key={p} className="flex items-center gap-1.5">
              <i className="h-3 w-3 rounded" style={{ background: PHASE_SOFT_VAR[p], boxShadow: `inset 0 0 0 1px ${PHASE_VAR[p]}33` }} /> {PHASE_NAME[p]}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <i className="h-3 w-3 rounded border-[1.5px] border-dashed" style={{ borderColor: PHASE_VAR.menstrual }} /> Expected period
          </li>
        </ul>
      </section>

      <aside className="animate-rise mt-8 space-y-3 lg:mt-16">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-3xl border border-(--color-line) bg-(--color-card) p-5">
            <p className="font-display text-3xl">{props.stats.periodDays}</p>
            <p className="mt-1 text-sm text-(--color-ink-muted)">period days</p>
          </div>
          <div className="rounded-3xl border border-(--color-line) bg-(--color-card) p-5">
            <p className="font-display text-3xl">{props.stats.logged}</p>
            <p className="mt-1 text-sm text-(--color-ink-muted)">days logged</p>
          </div>
        </div>
        <p className="px-1 text-xs leading-relaxed text-(--color-ink-faint)">
          {props.hasData
            ? "Tap any day to log flow, symptoms, mood or a note. Coloured days ahead are estimates."
            : "Tap the first day of your last period to get started."}
        </p>
      </aside>

      <Sheet open={!!selected} onClose={() => setSelectedKey(null)} label="Log a day">
        {selected && (
          <DayEditor
            key={selected.key}
            dateKey={selected.key}
            initial={selected.log}
            context={selected.context}
            onClose={() => setSelectedKey(null)}
          />
        )}
      </Sheet>
    </div>
  );
}
