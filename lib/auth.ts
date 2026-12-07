"use client";

import type { User } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { supabase } from "@/lib/supabase";

/**
 * Who is signed in (Supabase Auth), for showing the right screen.
 *
 * This only decides what the page SHOWS. What a visitor can actually read
 * or change is enforced by Row Level Security in the database
 * (supabase/schema.sql), so hiding a button here is never the protection.
 */

/** Derrick's account. Must match public.is_admin() in supabase/schema.sql. */
export const ADMIN_EMAIL = "apttmh.db@gmail.com";

export type AuthState = {
  /** False until the saved sign-in (if any) has been checked. */
  ready: boolean;
  user: User | null;
};

const SERVER: AuthState = { ready: false, user: null };
let state: AuthState = SERVER;
const listeners = new Set<() => void>();
let started = false;

function set(next: AuthState) {
  const same =
    state.ready === next.ready &&
    state.user?.id === next.user?.id &&
    state.user?.email_confirmed_at === next.user?.email_confirmed_at;
  if (same) return;
  state = next;
  listeners.forEach((l) => l());
}

function start() {
  if (started) return;
  started = true;
  const auth = supabase().auth;
  // Fires once with the saved session, then on every sign-in / sign-out
  // (also in other tabs).
  auth.onAuthStateChange((_event, session) => set({ ready: true, user: session?.user ?? null }));
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  start();
  return () => listeners.delete(cb);
}

export function useAuth(): AuthState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER,
  );
}

export function isAdminUser(user: User | null): boolean {
  return !!user && !!user.email_confirmed_at && user.email?.toLowerCase() === ADMIN_EMAIL;
}

export async function signInWithPassword(email: string, password: string): Promise<User> {
  const { data, error } = await supabase().auth.signInWithPassword({ email: email.trim(), password });
  if (error || !data.user) throw new Error(error?.message ?? "Sign-in failed.");
  return data.user;
}

export async function signOut(): Promise<void> {
  await supabase().auth.signOut();
}
