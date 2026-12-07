"use client";

import { useSyncExternalStore } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

/*
 * Customer sign-in for /account: Supabase Auth with an emailed sign-in link
 * ("magic link"). Row Level Security in the database then limits each
 * customer to their own purchases and bookings.
 */

/** The signed-in customer's email (confirmed by the emailed link), or null. */
export function useAccountEmail(): string | null {
  const { user } = useAuth();
  return user?.email_confirmed_at && user.email ? user.email.toLowerCase() : null;
}

/**
 * Emails a one-time sign-in link. Clicking it opens /account signed in.
 * Creates the sign-in account the first time a customer uses it.
 */
export async function sendSignInLink(email: string): Promise<void> {
  const { error } = await supabase().auth.signInWithOtp({
    email: email.trim().toLowerCase(),
    options: { emailRedirectTo: `${window.location.origin}/account`, shouldCreateUser: true },
  });
  if (error) {
    throw new Error(
      error.status === 429
        ? "Too many sign-in emails were sent. Please wait a few minutes and try again."
        : "We couldn't send the sign-in email. Please check the address and try again.",
    );
  }
}

// ---- Remembered email (only to pre-fill the sign-in box; not a sign-in) ----

const KEY = "coach-derrick:account-email";
const listeners = new Set<() => void>();

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** Remember the email used at checkout, so /account can pre-fill it. */
export function rememberEmail(email: string): void {
  try {
    localStorage.setItem(KEY, email.trim().toLowerCase());
  } catch {}
  listeners.forEach((l) => l());
}

export function useRememberedEmail(): string | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => null,
  );
}
