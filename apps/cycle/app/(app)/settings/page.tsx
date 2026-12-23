import Link from "next/link";
import { auth } from "@repo/auth";
import { ChevronRight, ShareIcon } from "@/components/icons";
import { logout } from "@/app/login/actions";
import { getContext } from "@/lib/context";
import { DeleteAllForm, PastPeriodForm } from "./forms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

function Card({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="animate-rise scroll-mt-24 rounded-3xl border border-(--color-line) bg-(--color-card) p-5">
      <h2 className="font-medium">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export default async function SettingsPage() {
  const [{ name, today, data, logs }, session] = await Promise.all([getContext(), auth()]);

  return (
    <div className="space-y-4">
      <h1 className="font-display animate-rise text-4xl">Settings</h1>

      <div className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0">
        <div className="space-y-4">
          <Card title="Add a past period" id="past">
            <p className="text-sm text-(--color-ink-muted)">
              Back-fill periods you remember. Cadence rebuilds your cycles around them.
            </p>
            <PastPeriodForm today={today} />
          </Card>

          <Link
            href="/settings/import"
            className="animate-rise flex items-center justify-between rounded-3xl border border-(--color-line) bg-(--color-card) p-5 active:bg-(--color-sunken)"
          >
            <div>
              <h2 className="font-medium">Import from Flo</h2>
              <p className="mt-1 text-sm text-(--color-ink-muted)">Upload the file Flo emails you. You check every row before anything is saved.</p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-(--color-ink-faint)" />
          </Link>

          <Card title="Add Cadence to your Home Screen">
            <ol className="space-y-2 text-sm text-(--color-ink-muted)">
              <li className="flex gap-2">
                <span className="font-medium text-(--color-ink)">1.</span>
                <span>
                  Open Cadence in Safari and tap Share <ShareIcon className="inline h-4 w-4 align-[-2px]" />.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="font-medium text-(--color-ink)">2.</span>
                <span>Choose Add to Home Screen. It opens full screen, like an app.</span>
              </li>
            </ol>
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Your data">
            <p className="text-sm text-(--color-ink-muted)">
              {data.length} cycle{data.length === 1 ? "" : "s"} and {logs.length} logged day{logs.length === 1 ? "" : "s"}.
              Everything lives in your own database. Cadence has no analytics, trackers or ads, and nothing is shared.
            </p>
            <a
              href="/api/export"
              className="mt-4 flex min-h-12 items-center justify-center rounded-2xl border border-(--color-line) text-sm font-medium active:bg-(--color-sunken)"
            >
              Download a copy (JSON)
            </a>
            <details className="mt-3">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-center text-sm font-medium text-(--color-phase-menstrual) [&::-webkit-details-marker]:hidden">
                Delete all my data
              </summary>
              <DeleteAllForm />
            </details>
          </Card>

          <Card title="Account">
            <p className="text-sm">{name}</p>
            <p className="text-sm text-(--color-ink-muted)">{session?.user?.email}</p>
            <form action={logout} className="mt-4">
              <button type="submit" className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-(--color-sunken) text-sm font-medium active:opacity-80">
                Sign out
              </button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
