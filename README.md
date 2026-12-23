# Cadence

A private, calm period tracker I built for exactly two accounts. It shows where you are in your cycle at a glance, estimates the next period and fertile window as honest ranges, and keeps every bit of the data in its own database: no analytics, no trackers, no sign-ups.

**See it:** https://adamcraigprice.github.io/Cadence/ (the showcase, with the real screens on a made-up demo account).

[![Cadence](docs/media/cadence-card.png)](https://adamcraigprice.github.io/Cadence/)

Cadence is the first app in a small personal platform: a pnpm monorepo where each app is its own Next.js project and they all share one database and one sign-in.

## What it does

- **Today:** the current cycle drawn as a ring, one slice per day, coloured by phase. Past days are solid and estimated days are pale, so you can see what's known and what's a guess. The cycle day, phase and one line about it sit in the middle.
- **Next period and fertile window:** shown as ranges built from the last six cycles, with how many cycles they're based on. The expected flow for each day of the next period is the most common level logged on that day before (flow is categorical, so it's the mode, not an average).
- **Logging:** tap a day to log flow, symptoms, mood and a note. Spotting is recorded but never starts a cycle.
- **Calendar:** a month view coloured by phase, with logged periods in solid colour and expected ones dashed.
- **Insights:** average cycle and period length, how much cycles vary, a bar chart of recent cycles, the symptoms and moods logged most and the phase each tends to show up in, and the full history.
- **Flo import:** Flo has no export button, so its data arrives as a JSON file from support with no fixed schema. Cadence reads it in the browser, pattern-matches dates, flow, symptoms and moods, and shows every period it found for you to fix or untick before anything is saved. Values it doesn't recognise are listed, not guessed.
- **Past periods:** a simple form to back-fill periods you remember.
- **Your data:** download everything as JSON or delete it all. Installs to the iPhone Home Screen as a full-screen app.

## How it works

- Cycles are derived from day logs, never edited by hand. A bleeding day starts a new cycle when the last bleeding day was more than 10 days earlier, and each cycle ends the day before the next begins. Every save rebuilds the user's cycles from their logs in one transaction, so editing, back-filling and importing can't leave them out of step.
- Phases are recomputed on every request and never stored: menstrual is the logged period, ovulation is a five-day window centred 14 days before the next start (the luteal phase is the steadier half), follicular comes before it and luteal after.
- An open cycle that runs past its estimate stays luteal until a period is actually logged, instead of painting days that never happened.
- "Today" is the person's own date, read from a time-zone cookie the browser sets, not the server's UTC date.
- All of the date maths uses date-only keys (`YYYY-MM-DD`) on UTC midnight, matching Postgres `date` columns, so nothing drifts across time zones.

## Privacy

It holds health data, so privacy came first:

- Two seeded accounts, credentials only. There is no sign-up page.
- No analytics, crash reporting, ads or third-party scripts. Fonts are downloaded at build time and served from the app itself.
- Every query is scoped to the signed-in user. Pages are sent with `Cache-Control: private, no-store`, `Referrer-Policy: no-referrer` and `X-Frame-Options: DENY`.
- The Flo file is parsed on the device. Nothing is uploaded until the preview is confirmed, and days already logged are never overwritten.
- Estimates are labelled as estimates, with a note that they aren't for contraception.

## Stack

Next.js 15 (App Router, React Server Components, server actions), React 19, TypeScript, Tailwind CSS 4 with hand-built components and no UI library, Prisma 6, PostgreSQL, Auth.js 5, pnpm workspaces, Node's built-in test runner. Hosted on Render.

```
apps/
  cycle/   Cadence (this app)
  hub/     the platform's landing page, one card per app
packages/
  db/      shared Prisma schema and client
  auth/    shared Auth.js config (cookie shared across subdomains)
  ui/      shared design tokens (colours, type, dark mode)
```

## Running it locally

Needs Node 22+, pnpm and a local Postgres.

```bash
pnpm install
cp .env.example packages/db/.env    # fill in DATABASE_URL and two made-up seed accounts
cp .env.example apps/cycle/.env     # DATABASE_URL, AUTH_SECRET (openssl rand -base64 32)
pnpm db:migrate                     # create the tables
pnpm db:seed                        # create the two accounts
pnpm --filter cycle seed:demo you@example.com   # optional: a made-up history (local databases only)
pnpm dev                            # http://localhost:3000
pnpm test                           # prediction, cycle and import tests
```

## Deploying on Render

One Web Service per app, all pointing at the same Render Postgres.

- **Build command:** `pnpm install --frozen-lockfile && pnpm build && pnpm db:deploy`
- **Start command:** `pnpm start`
- **Environment:** `DATABASE_URL`, `AUTH_SECRET`, `AUTH_TRUST_HOST=true`, and `AUTH_COOKIE_DOMAIN` (for example `.yourdomain.com`) once the hub and apps share a domain.

## Tests

`pnpm test` runs 27 tests on made-up histories: the rolling-average prediction and its range, mode-based expected flow, phase boundaries, overdue cycles, cycle grouping from logs, and the Flo importer against fabricated JSON and CSV files shaped like Flo's exports.
