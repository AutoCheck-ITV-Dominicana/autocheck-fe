import "server-only";
import { createClient } from "@supabase/supabase-js";

export const confirmationPath = "/auth/confirmar-correo";

export function emailProvider() {
  const url = process.env.AUTOCHECK_SUPABASE_AUTH_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Auth no está configurado.");
  return createClient(url, key, {
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
    global: { fetch: (input, init) => fetch(input, {
      ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
    }) },
  }).auth;
}
