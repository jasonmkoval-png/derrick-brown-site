import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase with the SECRET key, for the SERVER only (route handlers and the
 * Stripe webhook). It can do things visitors can't, like confirming a
 * payment, so it must never reach the browser: "server-only" above makes
 * the build fail if browser code imports this file.
 *
 * Supabase dashboard → Project Settings → API Keys → Secret keys
 * (starts with sb_secret_). Set it as SUPABASE_SECRET_KEY, without
 * NEXT_PUBLIC_ (that prefix would publish it to the browser).
 */
let client: SupabaseClient | null = null;

export function supabaseAdmin(): SupabaseClient {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error(
      "Supabase server access is not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY " +
        "(in .env.local for your computer, and in Vercel for the live site).",
    );
  }
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client;
}
