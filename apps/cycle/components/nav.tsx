"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { arcPath } from "@/lib/arc";
import { CalendarIcon, InsightsIcon, SettingsIcon, TodayIcon } from "./icons";

const TABS = [
  { href: "/", label: "Today", Icon: TodayIcon },
  { href: "/calendar", label: "Calendar", Icon: CalendarIcon },
  { href: "/insights", label: "Insights", Icon: InsightsIcon },
  { href: "/settings", label: "Settings", Icon: SettingsIcon },
];

function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path.startsWith(href);
}

/** Bottom tab bar on phones, a quiet top bar on wide screens. */
export function Nav() {
  const path = usePathname();
  return (
    <>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-(--color-line) bg-(--color-surface)/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-4">
          {TABS.map(({ href, label, Icon }) => {
            const active = isActive(path, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                    active ? "text-(--color-ink)" : "text-(--color-ink-faint)"
                  }`}
                >
                  <Icon className="h-6 w-6" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <header className="sticky top-0 z-30 hidden border-b border-(--color-line) bg-(--color-surface)/85 backdrop-blur-xl lg:block">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-8">
          <Link href="/" className="font-display flex items-center gap-2.5 text-xl">
            <Mark />
            Cadence
          </Link>
          <ul className="flex gap-1">
            {TABS.map(({ href, label }) => {
              const active = isActive(path, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "bg-(--color-ink) text-(--color-on-ink)"
                        : "text-(--color-ink-muted) hover:text-(--color-ink)"
                    }`}
                  >
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </header>
    </>
  );
}

/** The four-phase ring used as Cadence's mark. */
export function Mark({ size = 26 }: { size?: number }) {
  const colors = [
    "var(--color-phase-menstrual)",
    "var(--color-phase-follicular)",
    "var(--color-phase-ovulation)",
    "var(--color-phase-luteal)",
  ];
  return (
    <svg width={size} height={size} viewBox="0 0 26 26" aria-hidden>
      {colors.map((c, i) => (
        <path
          key={c}
          d={arcPath(13, 13, 10, i * 90 + 14, i * 90 + 76)}
          fill="none"
          stroke={c}
          strokeWidth="3.4"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}
