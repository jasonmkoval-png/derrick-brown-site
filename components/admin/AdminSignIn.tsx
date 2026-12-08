"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Alert, Field, Spinner, TextInput } from "@/components/ui/form";
import { isAdminUser, signInWithPassword, signOut, useAuth } from "@/lib/auth";

/** Email + password sign-in for Derrick. */
export function AdminSignIn() {
  const router = useRouter();
  const { ready, user } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Already signed in as Derrick: go straight to the dashboard.
  const isAdmin = isAdminUser(user);
  useEffect(() => {
    if (isAdmin) router.replace("/admin");
  }, [isAdmin, router]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const signedIn = await signInWithPassword(email, password);
      if (!isAdminUser(signedIn)) {
        await signOut();
        setError("That account doesn't have admin access.");
        setBusy(false);
        return;
      }
      router.replace("/admin");
    } catch {
      setError("That email and password don't match. Please try again.");
      setBusy(false);
    }
  };

  if (!ready || isAdmin) {
    return (
      <div role="status" className="flex items-center gap-3 text-fg-muted">
        <Spinner /> Loading…
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-lg border border-line bg-surface p-6 sm:p-8">
      <h2 className="font-display text-3xl font-bold uppercase tracking-wide">Admin sign-in</h2>
      <p className="mt-2 text-fg-muted">For authorized users only.</p>

      {error && (
        <div className="mt-6">
          <Alert title={error} />
        </div>
      )}

      <Field id="admin-email" label="Email" className="mt-6">
        {(a) => (
          <TextInput
            {...a}
            type="email"
            inputMode="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        )}
      </Field>
      <Field id="admin-password" label="Password" className="mt-5">
        {(a) => (
          <TextInput
            {...a}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        )}
      </Field>

      <Button type="submit" arrow className="mt-8 w-full sm:w-auto" disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
