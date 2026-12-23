import { Mark } from "@/components/nav";
import { login } from "./actions";

export const metadata = { title: "Sign in" };

const field =
  "min-h-13 w-full rounded-2xl border border-(--color-line) bg-(--color-card) px-4 text-base outline-none focus:border-(--color-ink-muted)";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 py-10">
      <div className="animate-rise">
        <Mark size={52} />
        <h1 className="font-display mt-6 text-5xl">Cadence</h1>
        <p className="mt-2 text-(--color-ink-muted)">A quiet place to keep track of your cycle.</p>
      </div>

      <form action={login} className="animate-rise mt-10 flex flex-col gap-3" style={{ animationDelay: "80ms" }}>
        <label className="block">
          <span className="sr-only">Email</span>
          <input type="email" name="email" required autoComplete="email" placeholder="Email" className={field} />
        </label>
        <label className="block">
          <span className="sr-only">Password</span>
          <input type="password" name="password" required autoComplete="current-password" placeholder="Password" className={field} />
        </label>

        {error && (
          <p role="alert" className="text-sm text-(--color-phase-menstrual)">
            That email or password didn&apos;t match. Try again.
          </p>
        )}

        <button type="submit" className="mt-2 min-h-13 rounded-2xl bg-(--color-ink) px-4 text-base font-medium text-(--color-on-ink) active:opacity-80">
          Sign in
        </button>
      </form>
      <p className="animate-rise mt-8 text-xs text-(--color-ink-faint)" style={{ animationDelay: "140ms" }}>
        Private by design. Two accounts, no sign-ups, no trackers.
      </p>
    </main>
  );
}
