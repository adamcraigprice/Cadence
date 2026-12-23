// Landing hub for the platform: one card per app. In production each app
// lives on its own subdomain; locally Cadence runs on :3000.
const CADENCE_URL = process.env.NEXT_PUBLIC_CYCLE_URL ?? "http://localhost:3000";

const APPS = [
  {
    name: "Cadence",
    blurb: "Cycle tracking, calm and private",
    href: CADENCE_URL,
    colors: ["#d4505c", "#4f977d", "#8468c7", "#c98a36"],
  },
];

function Ring({ colors }: { colors: string[] }) {
  return (
    <svg width="40" height="40" viewBox="0 0 26 26" aria-hidden>
      {colors.map((c, i) => {
        const a = ((i * 90 + 14 - 90) * Math.PI) / 180;
        const b = ((i * 90 + 76 - 90) * Math.PI) / 180;
        return (
          <path
            key={c}
            d={`M ${13 + 10 * Math.cos(a)} ${13 + 10 * Math.sin(a)} A 10 10 0 0 1 ${13 + 10 * Math.cos(b)} ${13 + 10 * Math.sin(b)}`}
            fill="none"
            stroke={c}
            strokeWidth="3.4"
            strokeLinecap="round"
          />
        );
      })}
    </svg>
  );
}

export default function HubPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 px-6 py-12">
      <div>
        <p className="text-sm text-(--color-ink-muted)">Welcome home</p>
        <h1 className="font-display mt-1 text-4xl">Your apps</h1>
      </div>
      <ul className="space-y-3">
        {APPS.map((app) => (
          <li key={app.name}>
            <a
              href={app.href}
              className="flex min-h-20 items-center gap-4 rounded-3xl border border-(--color-line) bg-(--color-card) px-5 transition-colors active:bg-(--color-sunken)"
            >
              <Ring colors={app.colors} />
              <span>
                <span className="font-display block text-xl">{app.name}</span>
                <span className="block text-sm text-(--color-ink-muted)">{app.blurb}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <p className="text-xs text-(--color-ink-faint)">More apps will live here as they&apos;re built.</p>
    </main>
  );
}
