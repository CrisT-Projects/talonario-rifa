import { createBrowserClient } from "@supabase/ssr";
import {
  KEEP_SESSION_MAX_AGE_SECONDS,
  shouldKeepSessionCookie,
} from "@/lib/supabase/session-persistence";

function parseDocumentCookies(): { name: string; value: string }[] {
  if (typeof document === "undefined" || !document.cookie) return [];
  return document.cookie.split("; ").reduce<{ name: string; value: string }[]>(
    (acc, part) => {
      const eqIndex = part.indexOf("=");
      if (eqIndex === -1) return acc;
      acc.push({
        name: part.slice(0, eqIndex),
        value: part.slice(eqIndex + 1),
      });
      return acc;
    },
    []
  );
}

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

  return createBrowserClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return parseDocumentCookies();
      },
      setAll(cookiesToSet) {
        if (typeof document === "undefined") return;
        const keepSignedIn = shouldKeepSessionCookie();
        const isHttps =
          typeof window !== "undefined" &&
          window.location.protocol === "https:";

        cookiesToSet.forEach(({ name, value, options }) => {
          const isDeleting = value === "" || options?.maxAge === 0;
          const parts = [`${name}=${value}`];
          parts.push(`Path=${options?.path ?? "/"}`);

          if (isDeleting) {
            parts.push("Max-Age=0");
          } else if (keepSignedIn) {
            const maxAge =
              typeof options?.maxAge === "number" && options.maxAge > 0
                ? options.maxAge
                : KEEP_SESSION_MAX_AGE_SECONDS;
            parts.push(`Max-Age=${maxAge}`);
          }
          // When !keepSignedIn, omit Max-Age/Expires so the cookie expires when the browser closes.

          const sameSite = options?.sameSite ?? "lax";
          if (typeof sameSite === "string") {
            parts.push(`SameSite=${sameSite}`);
          } else if (sameSite === true) {
            parts.push("SameSite=Strict");
          }

          if (options?.domain) {
            parts.push(`Domain=${options.domain}`);
          }

          if (options?.secure || isHttps) {
            parts.push("Secure");
          }

          document.cookie = parts.join("; ");
        });
      },
    },
  });
}
