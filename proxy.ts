import { createServerClient } from "@supabase/ssr";
import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { publicEnv } from "./lib/env/public";

const intl = createMiddleware(routing);

/**
 * Locale routing, then a Supabase session refresh for requests that carry a
 * session cookie. Cookies set on the response here are visible to cookies()
 * in the same request, so pages see the refreshed tokens. No access checks
 * happen here: each page and server action checks the user itself.
 */
export default async function proxy(request: NextRequest) {
  const response = intl(request);
  if (!request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) return response;

  const env = publicEnv();
  const supabase = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet, headers) => {
        for (const { name, value, options } of toSet) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });
  // Validates the token and refreshes it when expired; the result is not used here.
  await supabase.auth.getClaims();
  return response;
}

export const config = {
  // Skip API routes, Next internals, Vercel internals and files with an extension.
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
