# Cadence — Private Period Tracker (App 1 of a multi-app personal platform)

The app is called **Cadence** in the UI; its code lives in `apps/cycle`.

Private, two-user period tracking webapp. Built for exactly two accounts (no public signup, no third-party data sharing, no analytics SDKs). This is the first app in a personal multi-app platform — architecture must support adding sibling apps later without a rewrite.

## Tech stack

- **Framework:** Next.js 15 (App Router), TypeScript, React Server Components where sensible
- **Styling:** Tailwind CSS — no component library (keep it hand-built, minimal, modern)
- **Database:** PostgreSQL (Render managed Postgres)
- **ORM:** Prisma
- **Auth:** Auth.js (NextAuth) v5, Credentials provider only — two seeded accounts, no open registration
- **Hosting:** Render (Web Service, Node runtime), Render Postgres add-on
- **PWA:** `next-pwa` or hand-rolled manifest + service worker — installable to iOS home screen

## Commands

```bash
npm run dev          # local dev server
npm run build         # production build
npm run start         # run production build locally
npm run lint           # eslint
npx prisma migrate dev # create/apply a local migration
npx prisma studio      # inspect the DB visually
npx prisma db seed     # seed the two accounts
```

## Architecture: multi-app platform

This repo is structured as a **monorepo** (pnpm workspaces) so future apps can be added as siblings, not bolted onto this one:

```
/apps
  /hub          # root-domain landing page — links out to each app
  /cycle        # THIS app — period tracker
  # /future-app-2, /future-app-3 ... added later, same pattern
/packages
  /db           # shared Prisma schema + client
  /auth         # shared Auth.js config, session helpers
  /ui           # shared design tokens, Tailwind config, small shared components
```

- Each app in `/apps` is its own Next.js project, deployed as its **own Render Web Service**, on its **own subdomain** (e.g. `cycle.yourdomain.com`). The hub sits at the bare root domain.
- All apps share one Postgres database (via `/packages/db`) and one auth session (via `/packages/auth`), so logging in once at the hub — or at any app — works everywhere via a shared cookie domain (`.yourdomain.com`).
- Adding a new app later = new folder under `/apps`, new Render service pointed at it, no changes to this app's code.
- Don't let `/apps/cycle` import business logic from another app. Cross-app sharing only goes through `/packages`.

## Data model (core entities)

- `User` — id, email, name, hashed password. Exactly two rows, seeded — no signup flow.
- `Cycle` — id, userId, startDate, endDate (nullable until the cycle closes), predictedStartDate, predictedEndDate.
- `DayLog` — id, cycleId, date, flowIntensity (`none | spotting | light | medium | heavy`), symptoms (string array — cramps, headache, bloating, fatigue, etc.), mood (string array), notes (free text).
- Cycles are **derived from day logs**, never edited by hand: a bleeding day (light/medium/heavy) starts a new cycle when the previous bleeding day is more than 10 days earlier, and a cycle ends the day before the next one starts. Every write rebuilds the user's cycles from their logs in one transaction (`lib/cycles.ts`, `lib/store.ts`). Spotting is logged and shown but never starts a cycle.
- `CyclePhase` (computed, not stored) — derived per day from cycle day number: menstrual / follicular / ovulation / luteal. Don't persist this — recalculate from `Cycle` + `DayLog` so it stays correct if historical data is edited.

## Prediction logic

- **Next period date:** rolling average of the last 6 completed cycles' length (fewer if less history exists; fall back to a 28-day default only with zero history). Recompute after every new `Cycle` is logged — don't hardcode a static average.
- **Predicted flow heaviness (per day of predicted period):** for each day-of-cycle in the upcoming predicted period, look at the historical `flowIntensity` values logged on that same relative day across past cycles and take the mode (most common value), not a numeric average — flow intensity is categorical, not continuous.
- **Cycle phase display:** menstrual = period days as logged; follicular = day after period ends through predicted ovulation minus ~2 days; ovulation = a short window (~5 days) centered on predicted ovulation (predicted next period start minus ~14 days, the luteal phase length being the more stable part of the cycle); luteal = remainder until next period.
- Always show predictions as a **range with a confidence caveat**, not a single confident date — real cycles vary, and this matters more the less history exists. Don't present predicted flow heaviness as fact; label it "expected" or similar.

## Flo data import

Flo has no self-serve export button. The data arrives as a **JSON file emailed after an in-app "Contact us" data request** — raw digital values, no fixed public schema, and the exact field names/structure can vary. Build the importer defensively:

- Accept a JSON (or CSV, as a fallback path) file upload.
- Parse leniently: look for recognizable date fields and flow/symptom values by pattern-matching common key names (`period_start`, `flow`, `symptoms`, `date`, etc.) rather than assuming one exact schema.
- Show a **preview/mapping screen** before committing anything to the database — list what was parsed as which field, let the user fix misparsed rows or field mappings, then confirm import. Never silently import unverified data.
- If parsing confidence is low for a field, leave it blank rather than guessing — a missing flow value is better than a wrong one that skews the prediction model.
- Provide a manual bulk-entry fallback (a simple "add past cycle" form with start/end date + optional flow) for anything the importer can't handle, since Flo's export format isn't guaranteed to stay parseable.

## Feature set (v1)

- Calendar view: current month, color-coded by phase, tap a day to log/edit it
- Day logging: flow intensity, symptoms, mood, notes
- Cycle phase indicator (today's phase, shown prominently on the home view)
- Predictions: next period start date (range), predicted flow-by-day, fertile window / ovulation estimate
- Cycle history: past cycles list with average length, average period duration, simple trend view
- Flo import flow (upload → preview/map → confirm)
- Manual past-cycle entry (fallback / supplement to import)
- PWA install prompt / manifest so it adds cleanly to an iPhone home screen

## Mobile requirements — non-negotiable

- Every view must be fully usable on an iPhone 16 (390×844 logical pixels) in Safari — this is the primary real-world device, test against that viewport specifically, not just "responsive in general."
- Touch targets ≥44px (Apple's own HIG minimum).
- No hover-dependent interactions — this is a touch-first app.
- Calendar and forms must not require horizontal scrolling at any supported width.
- Test in actual Mobile Safari (or its responsive-mode emulation), not just Chrome DevTools — Safari's viewport/safe-area behavior differs enough to matter (respect `env(safe-area-inset-*)` for the notch/home-indicator area).

## Design direction

Simple, modern, calm — this is a private health app for two people, not a consumer product competing for engagement. Avoid gamification, streak pressure, or notification spam. Favor generous whitespace, a small restrained color palette (phase-based color coding is the one place color should carry meaning), and legible type at mobile sizes. No dark patterns, no upsells (there's nothing to sell).

## What Claude should NOT do without asking

- Don't add any third-party analytics, crash reporting, or tracking SDKs — this is private health data for two named people.
- Don't add social/sharing features beyond the two existing accounts.
- Don't change the shared `/packages/auth` or `/packages/db` in a way that could affect a future sibling app without flagging it first.
- Don't commit real cycle data, seed data with real dates/names, or `.env` files.

## Verification

- Prediction logic changes: write a quick unit test with a fabricated cycle history (not real data) and confirm the rolling average and mode-based flow prediction produce sane output.
- Mobile layout changes: check against a 390×844 viewport before considering the task done.
- Import changes: test against a fabricated JSON file shaped like Flo's known export fields, not real exported data.
