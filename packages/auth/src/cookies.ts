// Edge-safe module (no Prisma import) — safe to use from Next.js middleware.
// Cookie presence is a fast, non-authoritative signed-in check; the real
// check is `auth()` in server components / route handlers.
export const SESSION_COOKIE_NAMES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
];
