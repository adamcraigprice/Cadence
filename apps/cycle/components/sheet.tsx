"use client";

import { useEffect, type ReactNode } from "react";

/** Bottom sheet on phones, centred dialog on wide screens. */
export function Sheet({
  open,
  onClose,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center" role="dialog" aria-modal="true" aria-label={label}>
      <div className="animate-fade absolute inset-0 bg-black/35 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div className="animate-sheet relative max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-(--color-card) px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl lg:rounded-[28px] lg:p-7">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-(--color-line) lg:hidden" aria-hidden />
        {children}
      </div>
    </div>
  );
}
