"use client";

import { useState } from "react";
import Link from "next/link";
import type { Phase } from "@/lib/phase";
import type { DayLogValues } from "@/lib/log-options";
import { DayEditor } from "./day-editor";

export interface DayCell {
  key: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  phase: Phase | null;
  predicted: boolean;
  log: DayLogValues | null;
}

interface Props {
  monthLabel: string;
  prevHref: string;
  nextHref: string;
  cells: DayCell[];
  prediction: { label: string; basedOn: number } | null;
}

const PHASE_BG: Record<Phase, string> = {
  menstrual: "bg-(--color-phase-menstrual-soft)",
  follicular: "bg-(--color-phase-follicular-soft)",
  ovulation: "bg-(--color-phase-ovulation-soft)",
  luteal: "bg-(--color-phase-luteal-soft)",
};

const PHASE_DASHED: Record<Phase, string> = {
  menstrual: "border-(--color-phase-menstrual)",
  follicular: "border-(--color-phase-follicular)",
  ovulation: "border-(--color-phase-ovulation)",
  luteal: "border-(--color-phase-luteal)",
};

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

export function CalendarView({
  monthLabel,
  prevHref,
  nextHref,
  cells,
  prediction,
}: Props) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const selected = cells.find((c) => c.key === selectedKey) ?? null;

  const calendar = (
    <section className="rounded-2xl border border-stone-200 bg-white p-4 lg:p-6">
      <div className="flex items-center justify-between">
        <Link
          href={prevHref}
          className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-lg active:bg-stone-100"
          aria-label="Previous month"
        >
          ‹
        </Link>
        <h2 className="text-base font-semibold lg:text-lg">{monthLabel}</h2>
        <Link
          href={nextHref}
          className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-lg active:bg-stone-100"
          aria-label="Next month"
        >
          ›
        </Link>
      </div>

      <div className="mt-3 grid grid-cols-7 text-center text-xs font-medium text-(--color-ink-muted)">
        {WEEKDAYS.map((d, i) => (
          <div key={i} className="py-1">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell) => {
          const hasExtras =
            cell.log &&
            (cell.log.symptoms.length > 0 ||
              cell.log.mood.length > 0 ||
              cell.log.notes.length > 0);
          return (
            <button
              key={cell.key}
              type="button"
              onClick={() => setSelectedKey(cell.key)}
              aria-label={`Log ${cell.key}`}
              className={[
                "relative flex aspect-square min-h-11 flex-col items-center justify-center rounded-xl text-sm",
                cell.phase && !cell.predicted ? PHASE_BG[cell.phase] : "",
                cell.phase && cell.predicted
                  ? `border-2 border-dashed bg-white ${PHASE_DASHED[cell.phase]}`
                  : "",
                !cell.phase ? "bg-stone-50" : "",
                cell.inMonth ? "" : "opacity-35",
                cell.isToday ? "ring-2 ring-(--color-ink) ring-offset-1" : "",
                selectedKey === cell.key ? "outline-2 outline-stone-400" : "",
                "active:scale-95 transition-transform",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <span className={cell.isToday ? "font-bold" : ""}>{cell.day}</span>
              {hasExtras && (
                <span className="absolute bottom-1.5 h-1 w-1 rounded-full bg-(--color-ink-muted)" />
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-(--color-ink-muted)">
        <span className="flex items-center gap-1.5">
          <i className="h-3 w-3 rounded bg-(--color-phase-menstrual-soft)" />
          Period
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-3 w-3 rounded bg-(--color-phase-follicular-soft)" />
          Follicular
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-3 w-3 rounded bg-(--color-phase-ovulation-soft)" />
          Ovulation
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-3 w-3 rounded bg-(--color-phase-luteal-soft)" />
          Luteal
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-3 w-3 rounded border-2 border-dashed border-stone-400 bg-white" />
          Expected
        </span>
      </div>
    </section>
  );

  const predictionCard = prediction && (
    <section className="mt-4 rounded-2xl border border-stone-200 bg-white p-4 lg:p-5">
      <p className="text-sm">
        <span className="font-medium">Next period likely {prediction.label}</span>
      </p>
      <p className="mt-1 text-xs text-(--color-ink-muted)">
        {prediction.basedOn >= 2
          ? `Estimate based on your last ${prediction.basedOn} cycles — real cycles vary.`
          : "Rough estimate — there isn't much history yet, so take this with a grain of salt."}
      </p>
    </section>
  );

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start lg:gap-10">
      <div>
        {calendar}
        {predictionCard}
      </div>

      {/* Desktop: persistent side panel */}
      <aside className="hidden lg:block">
        {selected ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-6">
            <DayEditor
              key={selected.key}
              dateKey={selected.key}
              initial={selected.log}
              onClose={() => setSelectedKey(null)}
              showClose={false}
            />
          </div>
        ) : (
          <div className="flex min-h-64 items-center justify-center rounded-2xl border border-dashed border-stone-300 p-6 text-sm text-(--color-ink-muted)">
            Select a day to log flow, symptoms, mood or notes.
          </div>
        )}
      </aside>

      {/* Mobile: bottom sheet */}
      {selected && (
        <div className="lg:hidden">
          <div
            className="fixed inset-0 z-40 bg-black/30"
            onClick={() => setSelectedKey(null)}
            aria-hidden
          />
          <div className="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl">
            <DayEditor
              key={selected.key}
              dateKey={selected.key}
              initial={selected.log}
              onClose={() => setSelectedKey(null)}
              showClose
            />
          </div>
        </div>
      )}
    </div>
  );
}
