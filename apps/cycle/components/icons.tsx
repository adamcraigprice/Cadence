// Hand-drawn 24px line icons, so the app ships no icon library.
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = {
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export const TodayIcon = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 4a8 8 0 0 1 8 8" strokeWidth="3" />
  </svg>
);

export const CalendarIcon = (p: P) => (
  <svg {...base} {...p}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </svg>
);

export const InsightsIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M5 20V13M10 20V6M15 20v-9M20 20V9" />
  </svg>
);

export const SettingsIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <circle cx="15" cy="7" r="2" />
    <circle cx="9" cy="17" r="2" />
  </svg>
);

export const ChevronLeft = (p: P) => (
  <svg {...base} {...p}>
    <path d="m14.5 6-6 6 6 6" />
  </svg>
);

export const ChevronRight = (p: P) => (
  <svg {...base} {...p}>
    <path d="m9.5 6 6 6-6 6" />
  </svg>
);

export const CloseIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

export const PlusIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const ShareIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M12 3v12M8 7l4-4 4 4" />
    <path d="M6 11H5a1 1 0 0 0-1 1v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a1 1 0 0 0-1-1h-1" />
  </svg>
);

/** A drop whose fill shows flow level: 0 none … 4 heavy. */
export function Drop({ level, className = "" }: { level: number; className?: string }) {
  const fill = Math.max(0, Math.min(4, level)) / 4;
  const id = `d${level}`;
  return (
    <svg viewBox="0 0 16 20" width="16" height="20" className={className} aria-hidden>
      <defs>
        <clipPath id={id}>
          <rect x="0" y={20 - 20 * fill} width="16" height={20 * fill} />
        </clipPath>
      </defs>
      <path
        d="M8 1.5C8 1.5 2 8.6 2 12.6a6 6 0 0 0 12 0C14 8.6 8 1.5 8 1.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M8 1.5C8 1.5 2 8.6 2 12.6a6 6 0 0 0 12 0C14 8.6 8 1.5 8 1.5Z"
        fill="currentColor"
        clipPath={`url(#${id})`}
      />
    </svg>
  );
}
