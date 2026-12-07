"use client";

import { useSyncExternalStore } from "react";

/*
 * MOCK sign-in for /account: remembers an email address in this browser.
 * NOT secure: anyone who types an email sees that account's (test) data.
 * TODO: Supabase — replace with Supabase Auth (emailed magic link or code)
 * and read the signed-in user on the server; Row Level Security then limits
 * each customer to their own purchases and bookings.
 */
const KEY = "coach-derrick:account-email";
const listeners = new Set<() => void>();

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setAccountEmail(email: string | null): void {
  try {
    if (email) localStorage.setItem(KEY, email.trim().toLowerCase());
    else localStorage.removeItem(KEY);
  } catch {}
  listeners.forEach((l) => l());
}

export function useAccountEmail(): string | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      const onStorage = (e: StorageEvent) => e.key === KEY && cb();
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", onStorage);
      };
    },
    read,
    () => null,
  );
}
