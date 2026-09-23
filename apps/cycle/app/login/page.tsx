import { login } from "./actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-10">
      <h1 className="text-2xl font-semibold">Cycle</h1>
      <p className="mt-1 text-sm text-(--color-ink-muted)">Sign in to continue</p>

      <form action={login} className="mt-8 flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Email</span>
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            className="min-h-12 rounded-xl border border-stone-300 bg-white px-4 text-base"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Password</span>
          <input
            type="password"
            name="password"
            required
            autoComplete="current-password"
            className="min-h-12 rounded-xl border border-stone-300 bg-white px-4 text-base"
          />
        </label>

        {error && (
          <p className="text-sm text-(--color-phase-menstrual)">
            That email or password didn&apos;t match. Try again.
          </p>
        )}

        <button
          type="submit"
          className="mt-2 min-h-12 rounded-xl bg-stone-900 px-4 text-base font-medium text-white active:bg-stone-700"
        >
          Sign in
        </button>
      </form>
    </main>
  );
}
