import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAMES } from "@repo/auth/cookies";

// Fast cookie-presence gate only — runs on the edge runtime, so it must not
// import Prisma. The authoritative session check is `auth()` in each page.
export function middleware(request: NextRequest) {
  const hasSessionCookie = SESSION_COOKIE_NAMES.some((name) => request.cookies.has(name));
  const isLoginPage = request.nextUrl.pathname === "/login";

  if (!hasSessionCookie && !isLoginPage) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (hasSessionCookie && isLoginPage) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  const response = NextResponse.next();
  // Health data: never let a shared cache or the back/forward cache keep it.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: [
    "/((?!api/auth|_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|ico|webp)$).*)",
  ],
};
