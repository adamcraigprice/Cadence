"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatKey } from "@/lib/dates";
import {
  FLOW_LEVELS,
  MOOD_OPTIONS,
  SYMPTOM_OPTIONS,
  type DayLogValues,
  type Flow,
} from "@/lib/log-options";
import { saveDayLog } from "../actions/day-log";

interface Props {
  dateKey: string;
  initial: DayLogValues | null;
  onClose: () => void;
  showClose: boolean;
}

function toggle(list: string[], value: string): string[] {
  return list.includes(value)
    ? list.filter((v) => v !== value)
    : [...list, value];
}

export function DayEditor({ dateKey, initial, onClose, showClose }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [flow, setFlow] = useState<Flow>(initial?.flow ?? "none");
  const [symptoms, setSymptoms] = useState<string[]>(initial?.symptoms ?? []);
  const [mood, setMood] = useState<string[]>(initial?.mood ?? []);
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState<string | null>(null);

  const submit = (values: {
    flow: Flow;
    symptoms: string[];
    mood: string[];
    notes: string;
  }) => {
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
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold">
          {formatKey(dateKey, {
            weekday: "short",
            month: "long",
            day: "numeric",
          })}
        </h3>
        {showClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-xl text-(--color-ink-muted) active:bg-stone-100"
          >
            ×
          </button>
        )}
      </div>

      <fieldset className="mt-4">
        <legend className="text-sm font-medium">Flow</legend>
        <div className="mt-2 grid grid-cols-5 gap-1.5">
          {FLOW_LEVELS.map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setFlow(level)}
              className={`min-h-11 rounded-lg border px-1 text-xs font-medium capitalize ${
                flow === level
                  ? "border-(--color-phase-menstrual) bg-(--color-phase-menstrual-soft)"
                  : "border-stone-300 bg-white active:bg-stone-100"
              }`}
            >
              {level}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-4">
        <legend className="text-sm font-medium">Symptoms</legend>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {SYMPTOM_OPTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSymptoms((prev) => toggle(prev, s))}
              className={`min-h-11 rounded-full border px-3.5 text-sm capitalize ${
                symptoms.includes(s)
                  ? "border-(--color-ink) bg-(--color-ink) text-white"
                  : "border-stone-300 bg-white active:bg-stone-100"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-4">
        <legend className="text-sm font-medium">Mood</legend>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {MOOD_OPTIONS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMood((prev) => toggle(prev, m))}
              className={`min-h-11 rounded-full border px-3.5 text-sm capitalize ${
                mood.includes(m)
                  ? "border-(--color-ink) bg-(--color-ink) text-white"
                  : "border-stone-300 bg-white active:bg-stone-100"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="mt-4 block">
        <span className="text-sm font-medium">Notes</span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          className="mt-2 w-full rounded-xl border border-stone-300 bg-white p-3 text-base"
          placeholder="Anything worth remembering…"
        />
      </label>

      {error && (
        <p className="mt-3 text-sm text-(--color-phase-menstrual)">{error}</p>
      )}

      <div className="mt-5 flex gap-2">
        {initial && (
          <button
            type="button"
            disabled={isPending}
            onClick={() =>
              submit({ flow: "none", symptoms: [], mood: [], notes: "" })
            }
            className="min-h-12 rounded-xl border border-stone-300 bg-white px-4 text-sm font-medium text-(--color-ink-muted) active:bg-stone-100 disabled:opacity-50"
          >
            Clear day
          </button>
        )}
        <button
          type="button"
          disabled={isPending}
          onClick={() => submit({ flow, symptoms, mood, notes })}
          className="min-h-12 flex-1 rounded-xl bg-(--color-ink) px-4 text-base font-medium text-white active:opacity-80 disabled:opacity-50"
        >
          {isPending ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}
