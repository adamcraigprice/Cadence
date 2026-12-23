// The Today dial: the current cycle drawn as one ring, each day a slice
// coloured by phase, with a marker on today. Past days are solid; expected
// days are paler, so the ring itself shows what's known and what's a guess.

import { arcPath, pointOn } from "@/lib/arc";
import { PHASE_VAR } from "@/lib/phase-copy";
import type { Phase } from "@/lib/phase";

export interface RingDay {
  phase: Phase;
  predicted: boolean;
}

export function CycleRing({
  days,
  todayIndex,
  children,
}: {
  days: RingDay[];
  todayIndex: number;
  children?: React.ReactNode;
}) {
  const size = 300;
  const c = size / 2;
  const r = 128;
  const n = Math.max(days.length, 1);
  const step = 360 / n;
  const gap = Math.min(1.6, step * 0.28);
  const [mx, my] = pointOn(c, c, r, (todayIndex + 0.5) * step);

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[300px]">
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full" role="img" aria-label={`Day ${todayIndex + 1} of about ${n}`}>
        <circle cx={c} cy={c} r={r} fill="none" stroke="var(--color-line)" strokeWidth="1" />
        {days.map((d, i) => (
          <path
            key={i}
            d={arcPath(c, c, r, i * step + gap / 2, (i + 1) * step - gap / 2)}
            fill="none"
            stroke={PHASE_VAR[d.phase]}
            strokeWidth={i === todayIndex ? 22 : 16}
            strokeOpacity={d.predicted && i !== todayIndex ? 0.32 : 1}
            strokeLinecap="butt"
          />
        ))}
        {/* tick every 7 days */}
        {days.map((_, i) =>
          i % 7 === 0 ? (
            <circle key={`t${i}`} cx={pointOn(c, c, r - 22, i * step)[0]} cy={pointOn(c, c, r - 22, i * step)[1]} r="1.6" fill="var(--color-ink-faint)" />
          ) : null,
        )}
        <circle cx={mx} cy={my} r="13" fill="var(--color-card)" stroke="var(--color-ink)" strokeWidth="2.5" />
        <circle cx={mx} cy={my} r="4" fill="var(--color-ink)" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}
