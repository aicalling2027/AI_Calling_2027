import { cookies, headers } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  isSupabaseConfigured,
  supabasePublishableKey,
  supabaseUrl,
} from "@/lib/supabase/config";

/**
 * Server-side client for route handlers, server actions and server components.
 * Returns `null` when the project credentials are missing.
 */
export async function createClient(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured) return null;

  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  const isHttps = headerList.get("x-forwarded-proto") === "https";
  const iframeCookieOptions = isHttps
    ? { sameSite: "none" as const, secure: true, partitioned: true }
    : undefined;

  return createServerClient(supabaseUrl, supabasePublishableKey, {
    cookieOptions: iframeCookieOptions,
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(
              name,
              value,
              iframeCookieOptions ? { ...options, ...iframeCookieOptions } : options,
            );
          }
        } catch {
          // Server components cannot write cookies. The proxy in src/proxy.ts
          // performs the refresh and writes the updated session instead.
        }
      },
    },
  });
}
