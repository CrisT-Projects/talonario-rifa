import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  KEEP_SESSION_COOKIE,
  KEEP_SESSION_MAX_AGE_SECONDS,
} from "@/lib/supabase/session-persistence";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return supabaseResponse;
  }

  const keepSession =
    request.cookies.get(KEEP_SESSION_COOKIE)?.value !== "0";

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) => {
          const isDeleting = value === "" || options?.maxAge === 0;
          if (isDeleting) {
            supabaseResponse.cookies.set(name, value, options);
            return;
          }

          if (!keepSession) {
            const sessionOnlyOptions = { ...options };
            delete sessionOnlyOptions.maxAge;
            delete sessionOnlyOptions.expires;
            supabaseResponse.cookies.set(name, value, sessionOnlyOptions);
          } else {
            supabaseResponse.cookies.set(name, value, {
              ...options,
              maxAge:
                typeof options?.maxAge === "number" && options.maxAge > 0
                  ? options.maxAge
                  : KEEP_SESSION_MAX_AGE_SECONDS,
            });
          }
        });
        Object.entries(headers).forEach(([key, value]) =>
          supabaseResponse.headers.set(key, value)
        );
      },
    },
  });

  await supabase.auth.getClaims();

  return supabaseResponse;
}
