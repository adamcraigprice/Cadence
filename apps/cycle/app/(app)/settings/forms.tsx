"use client";

import { useActionState, useState } from "react";
import { addPastPeriod, deleteAllData, type ActionState } from "@/app/actions/history";
import { Drop } from "@/components/icons";
import { addDays } from "@/lib/dates";

const field =
  "min-h-12 w-full rounded-2xl border border-(--color-line) bg-(--color-sunken) px-4 text-base outline-none focus:border-(--color-ink-muted)";

export function PastPeriodForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState<ActionState | null, FormData>(addPastPeriod, null);
  const [flow, setFlow] = useState("medium");
  const [start, setStart] = useState("");

  return (
    <form action={action} className="mt-4 space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="text-xs text-(--color-ink-muted)">First day</span>
          <input type="date" name="start" required max={today} value={start} onChange={(e) => setStart(e.target.value)} className={`${field} mt-1`} />
        </label>
        <label className="block">
          <span className="text-xs text-(--color-ink-muted)">Last day</span>
          <input
            type="date"
            name="end"
            required
            min={start || undefined}
            max={start ? (addDays(start, 13) < today ? addDays(start, 13) : today) : today}
            className={`${field} mt-1`}
          />
        </label>
      </div>
      <fieldset>
        <legend className="text-xs text-(--color-ink-muted)">How heavy, mostly</legend>
        <input type="hidden" name="flow" value={flow} />
        <div className="mt-1 grid grid-cols-3 gap-2">
          {(["light", "medium", "heavy"] as const).map((f, i) => (
            <button
              key={f}
              type="button"
              onClick={() => setFlow(f)}
              aria-pressed={flow === f}
              className={`flex min-h-12 items-center justify-center gap-2 rounded-2xl border text-sm capitalize ${
                flow === f ? "border-(--color-phase-menstrual) bg-(--color-phase-menstrual-soft)" : "border-(--color-line)"
              }`}
            >
              <Drop level={i + 2} className="text-(--color-phase-menstrual)" />
              {f}
            </button>
          ))}
        </div>
      </fieldset>
      <button
        type="submit"
        disabled={pending}
        className="min-h-12 w-full rounded-2xl bg-(--color-ink) text-base font-medium text-(--color-on-ink) active:opacity-80 disabled:opacity-50"
      >
        {pending ? "Adding…" : "Add period"}
      </button>
      {state && (
        <p role="status" className={`text-sm ${state.ok ? "text-(--color-phase-follicular)" : "text-(--color-phase-menstrual)"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}

export function DeleteAllForm() {
  const [state, action, pending] = useActionState<ActionState | null, FormData>(deleteAllData, null);
  return (
    <form action={action} className="mt-2 space-y-2 rounded-2xl bg-(--color-sunken) p-4">
      <p className="text-sm text-(--color-ink-muted)">
        This removes every cycle and day you&apos;ve logged. It can&apos;t be undone, so download a copy first if you might want it. Type <b>delete</b> to confirm.
      </p>
      <input name="confirm" autoComplete="off" autoCapitalize="none" className={field} aria-label="Type delete to confirm" />
      <button type="submit" disabled={pending} className="min-h-12 w-full rounded-2xl bg-(--color-phase-menstrual) text-sm font-medium text-white disabled:opacity-50">
        {pending ? "Deleting…" : "Delete everything"}
      </button>
      {state && <p className="text-sm text-(--color-ink-muted)">{state.message}</p>}
    </form>
  );
}
