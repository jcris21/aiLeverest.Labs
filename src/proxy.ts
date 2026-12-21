import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { geolocation } from "@vercel/functions";

const LANG_COOKIE = "lang";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

// ISO 3166-1 alpha-2 codes of countries where Spanish is the main or an
// official language. Anything else defaults to English.
const SPANISH_SPEAKING_COUNTRIES = new Set([
  "ES", "MX", "AR", "CO", "CL", "PE", "VE", "EC", "GT", "CU", "BO",
  "DO", "HN", "PY", "SV", "NI", "CR", "PA", "UY", "PR", "GQ",
]);

/**
 * Sets a `lang` cookie from the visitor's IP country on their first visit, so
 * the ES/EN selector starts on the right default. It never overrides a
 * cookie the visitor (or their own manual ES/EN click) already set.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has(LANG_COOKIE)) {
    return NextResponse.next();
  }

  const { country } = geolocation(request);
  // No country header (e.g. local dev, or a CDN that doesn't set it) keeps
  // the previous default of Spanish.
  const lang = country && !SPANISH_SPEAKING_COUNTRIES.has(country) ? "en" : "es";

  const response = NextResponse.next();
  response.cookies.set(LANG_COOKIE, lang, {
    maxAge: ONE_YEAR_SECONDS,
    path: "/",
    sameSite: "lax",
  });
  return response;
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|.*\\..*).*)"],
};
