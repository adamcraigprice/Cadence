"use client";

import { useState, type ReactNode } from "react";
import type { DayLogValues } from "@/lib/log-options";
import { DayEditor } from "./day-editor";
import { Sheet } from "./sheet";

/** Any button that opens the day editor for one date. */
export function LogButton({
  dateKey,
  initial,
  context,
  className,
  children,
}: {
  dateKey: string;
  initial: DayLogValues | null;
  context?: string;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} label="Log a day">
        <DayEditor dateKey={dateKey} initial={initial} context={context} onClose={() => setOpen(false)} />
      </Sheet>
    </>
  );
}
