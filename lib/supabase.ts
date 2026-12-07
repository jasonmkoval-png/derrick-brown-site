import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * The one Supabase connection the site uses (database + sign-in).
 *
 * Uses only the PUBLISHABLE key, which is safe in the browser: Row Level
 * Security in supabase/schema.sql decides what each visitor may read or
 * change. Never put the secret key in browser code.
 *
 * In the browser the sign-in session is remembered; on the server (e.g. the
 * home page) the connection is anonymous and only reads public data.
 */
let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (client) return client;
  // Written out in full so Next.js can insert the values at build time.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY " +
        "(in .env.local for your computer, and in Vercel for the live site).",
    );
  }
  const inBrowser = typeof window !== "undefined";
  client = createClient(url, key, {
    auth: { persistSession: inBrowser, autoRefreshToken: inBrowser, detectSessionInUrl: inBrowser },
  });
  return client;
}
