// All calendar math uses date-only keys ("YYYY-MM-DD") backed by UTC-midnight
// Dates, matching how Prisma returns `@db.Date` columns — this keeps day
// arithmetic immune to local-timezone drift.

export function parseKey(key: string): Date {
  return new Date(`${key}T00:00:00.000Z`);
}

export function toKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(key: string, n: number): string {
  const d = parseKey(key);
  d.setUTCDate(d.getUTCDate() + n);
  return toKey(d);
}

/** Whole days from b to a (a - b). */
export function diffDays(a: string, b: string): number {
  return Math.round((parseKey(a).getTime() - parseKey(b).getTime()) / 86_400_000);
}

/** Today as a date key in the server's local timezone. */
export function localTodayKey(): string {
  const n = new Date();
  const pad = (x: number) => String(x).padStart(2, "0");
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`;
}

export function formatKey(
  key: string,
  options: Intl.DateTimeFormatOptions,
): string {
  return parseKey(key).toLocaleDateString("en-CA", {
    ...options,
    timeZone: "UTC",
  });
}

export const shortDate = (key: string) => formatKey(key, { month: "short", day: "numeric" });

/** "Dec 29 – Jan 1", or "Dec 29 – 31" within one month. */
export function rangeLabel(a: string, b: string): string {
  if (a === b) return shortDate(a);
  if (a.slice(0, 7) === b.slice(0, 7)) return `${shortDate(a)} – ${Number(b.slice(8, 10))}`;
  return `${shortDate(a)} – ${shortDate(b)}`;
}
