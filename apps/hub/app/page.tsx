// Landing hub for the platform — one card per app. In production each app
// lives on its own subdomain; locally cycle runs on :3000.
const CYCLE_URL = process.env.NEXT_PUBLIC_CYCLE_URL ?? "http://localhost:3000";

export default function HubPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-6 py-10">
      <h1 className="text-2xl font-semibold">Apps</h1>
      <a
        href={CYCLE_URL}
        className="flex min-h-16 items-center rounded-2xl border border-stone-200 bg-white px-6 text-base font-medium active:bg-stone-100"
      >
        Cycle
        <span className="ml-2 text-sm font-normal text-(--color-ink-muted)">
          period tracker
        </span>
      </a>
    </main>
  );
}
