// "Today" depends on where the person is, not where the server is (Render
// runs in UTC, so a Toronto evening would already be tomorrow). The browser
// writes its IANA time zone to a `tz` cookie (see components/time-zone.tsx).

import { cookies } from "next/headers";

export function todayKeyIn(timeZone: string | undefined, now = new Date()): string {
  try {
    if (timeZone) {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(now);
    }
  } catch {
    // Unknown zone: fall through to the server's own date.
  }
  const pad = (x: number) => String(x).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export async function getTodayKey(): Promise<string> {
  const jar = await cookies();
  const tz = jar.get("tz")?.value;
  return todayKeyIn(tz ? decodeURIComponent(tz) : undefined);
}
