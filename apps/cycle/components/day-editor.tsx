"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatKey } from "@/lib/dates";
import {
  FLOW_LABEL,
  FLOW_LEVELS,
  MOOD_OPTIONS,
  SYMPTOM_OPTIONS,
  type DayLogValues,
  type Flow,
} from "@/lib/log-options";
import { saveDayLog } from "@/app/actions/day-log";
import { CloseIcon, Drop } from "./icons";

interface Props {
  dateKey: string;
  initial: DayLogValues | null;
  onClose: () => void;
  /** Shown under the date, e.g. "Cycle day 12 · Follicular". */
  context?: string;
}

function toggle(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function Chip({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`min-h-11 rounded-full border px-4 text-sm transition-colors first-letter:uppercase ${
        on
          ? "border-(--color-ink) bg-(--color-ink) text-(--color-on-ink)"
          : "border-(--color-line) bg-(--color-card) text-(--color-ink) active:bg-(--color-sunken)"
      }`}
    >
      {label}
    </button>
  );
}

export function DayEditor({ dateKey, initial, onClose, context }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [flow, setFlow] = useState<Flow>(initial?.flow ?? "none");
  const [symptoms, setSymptoms] = useState<string[]>(initial?.symptoms ?? []);
  const [mood, setMood] = useState<string[]>(initial?.mood ?? []);
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState<string | null>(null);

  const submit = (values: DayLogValues) => {
    setError(null);
    startTransition(async () => {
      const result = await saveDayLog({ date: dateKey, ...values });
      if (!result.ok) {
        setError(result.error ?? "Something went wrong.");
        return;
      }
      router.refresh();
      onClose();
    });
  };

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl">
            {formatKey(dateKey, { weekday: "long", month: "long", day: "numeric" })}
          </h2>
          {context && <p className="mt-0.5 text-sm text-(--color-ink-muted)">{context}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-(--color-ink-muted) active:bg-(--color-sunken)"
        >
          <CloseIcon className="h-5 w-5" />
        </button>
      </div>

      <fieldset className="mt-6">
        <legend className="text-xs font-semibold tracking-wide text-(--color-ink-muted) uppercase">Flow</legend>
        <div className="mt-2.5 grid grid-cols-5 gap-2">
          {FLOW_LEVELS.map((level, i) => {
            const on = flow === level;
            return (
              <button
                key={level}
                type="button"
                onClick={() => setFlow(level)}
                aria-pressed={on}
                className={`flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-2xl border text-xs font-medium transition-all ${
                  on
                    ? "border-(--color-phase-menstrual) bg-(--color-phase-menstrual-soft) text-(--color-ink)"
                    : "border-(--color-line) bg-(--color-card) text-(--color-ink-muted) active:bg-(--color-sunken)"
                }`}
              >
                <Drop level={i} className={i === 0 ? "text-(--color-ink-faint)" : "text-(--color-phase-menstrual)"} />
                {FLOW_LABEL[level]}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-xs font-semibold tracking-wide text-(--color-ink-muted) uppercase">Symptoms</legend>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {SYMPTOM_OPTIONS.map((s) => (
            <Chip key={s} label={s} on={symptoms.includes(s)} onClick={() => setSymptoms((p) => toggle(p, s))} />
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-xs font-semibold tracking-wide text-(--color-ink-muted) uppercase">Mood</legend>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {MOOD_OPTIONS.map((m) => (
            <Chip key={m} label={m} on={mood.includes(m)} onClick={() => setMood((p) => toggle(p, m))} />
          ))}
        </div>
      </fieldset>

      <label className="mt-6 block">
        <span className="text-xs font-semibold tracking-wide text-(--color-ink-muted) uppercase">Notes</span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          maxLength={2000}
          className="mt-2.5 w-full resize-none rounded-2xl border border-(--color-line) bg-(--color-sunken) p-3.5 text-base outline-none placeholder:text-(--color-ink-faint) focus:border-(--color-ink-muted)"
          placeholder="Anything worth remembering"
        />
      </label>

      {error && (
        <p role="alert" className="mt-3 text-sm text-(--color-phase-menstrual)">
          {error}
        </p>
      )}

      <div className="mt-6 flex gap-2">
        {initial && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => submit({ flow: "none", symptoms: [], mood: [], notes: "" })}
            className="min-h-12 rounded-2xl border border-(--color-line) px-5 text-sm font-medium text-(--color-ink-muted) active:bg-(--color-sunken) disabled:opacity-50"
          >
            Clear day
          </button>
        )}
        <button
          type="button"
          disabled={isPending}
          onClick={() => submit({ flow, symptoms, mood, notes })}
          className="min-h-12 flex-1 rounded-2xl bg-(--color-ink) px-5 text-base font-medium text-(--color-on-ink) active:opacity-80 disabled:opacity-50"
        >
          {isPending ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}
