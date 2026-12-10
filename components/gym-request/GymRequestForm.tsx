"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Alert, Field, Spinner, TextArea, TextInput } from "@/components/ui/form";
import { TOO_MANY_TRIES } from "@/lib/payments";
import {
  emptyGymRequest,
  GYM_REQUEST_LIMITS,
  validateGymRequest,
  type GymRequestDraft,
} from "@/lib/gym-request";

const fieldId = (key: string) => `gr-${key}`;

/** The "request a different gym" form. Sends to app/api/gym-request. */
export function GymRequestForm() {
  const [value, setValue] = useState<GymRequestDraft>(emptyGymRequest);
  const [website, setWebsite] = useState(""); // hidden spam trap
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);

  const errors = validateGymRequest(value);
  const errorKeys = Object.keys(errors) as (keyof GymRequestDraft)[];
  const show = (k: keyof GymRequestDraft) => (submitted || touched.has(k) ? errors[k] : undefined);
  const touch = (k: string) => setTouched((t) => (t.has(k) ? t : new Set(t).add(k)));
  const set = (patch: Partial<GymRequestDraft>) => setValue((v) => ({ ...v, ...patch }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setFailure(null);
    if (errorKeys.length > 0) {
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/gym-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...value, website }),
      });
      const result = (await res.json().catch(() => null)) as { ok: boolean; message?: string } | null;
      if (result?.ok) {
        setSent(true);
        requestAnimationFrame(() => doneRef.current?.focus());
        return;
      }
      setFailure(
        result?.message ??
          (res.status === 429 ? TOO_MANY_TRIES : "Something went wrong. Please try again."),
      );
    } catch {
      setFailure("We couldn't send your request. Please check your connection and try again.");
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <div ref={doneRef} tabIndex={-1} className="focus:outline-none">
        <Alert tone="success" title="Request sent">
          Thanks, {value.name.trim().split(" ")[0]}! Derrick will get back to you at {value.email.trim()} about training at{" "}
          {value.gymName.trim()}.
        </Alert>
      </div>
    );
  }

  const text = (k: keyof GymRequestDraft, label: string, props: { type?: string; autoComplete?: string; hint?: string }) => (
    <Field id={fieldId(k)} label={label} error={show(k)} hint={props.hint}>
      {(a11y) => (
        <TextInput
          {...a11y}
          type={props.type ?? "text"}
          autoComplete={props.autoComplete}
          value={value[k]}
          invalid={!!show(k)}
          onChange={(e) => set({ [k]: e.target.value })}
          onBlur={() => touch(k)}
        />
      )}
    </Field>
  );

  return (
    <form noValidate onSubmit={submit} className="space-y-8">
      {submitted && errorKeys.length > 0 && (
        <div ref={summaryRef} tabIndex={-1} className="focus:outline-none">
          <Alert tone="error" title={`Please fix ${errorKeys.length} ${errorKeys.length === 1 ? "field" : "fields"}`}>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {errorKeys.map((k) => (
                <li key={k}>
                  <a href={`#${fieldId(k)}`} className="underline underline-offset-2 hover:text-fg">
                    {errors[k]}
                  </a>
                </li>
              ))}
            </ul>
          </Alert>
        </div>
      )}
      {failure && <Alert title="Request not sent">{failure}</Alert>}

      <fieldset className="space-y-6">
        <legend className="text-xs font-semibold uppercase tracking-[0.2em] text-fg-subtle">Your details</legend>
        {text("name", "Your name", { autoComplete: "name" })}
        <div className="grid gap-6 sm:grid-cols-2">
          {text("email", "Email", { type: "email", autoComplete: "email" })}
          {text("phone", "Phone", { type: "tel", autoComplete: "tel" })}
        </div>
      </fieldset>

      <fieldset className="space-y-6">
        <legend className="text-xs font-semibold uppercase tracking-[0.2em] text-fg-subtle">The gym</legend>
        {text("gymName", "Gym name", { hint: "e.g. your school gym, a rec center or a club facility." })}
        {text("gymAddress", "Address or city", { autoComplete: "off" })}
        <Field
          id={fieldId("preferredTimes")}
          label="Preferred days and times"
          optional
          error={show("preferredTimes")}
          hint="e.g. weekday evenings after 5, or Saturday mornings."
        >
          {(a11y) => (
            <TextInput
              {...a11y}
              value={value.preferredTimes}
              maxLength={GYM_REQUEST_LIMITS.preferredTimes}
              invalid={!!show("preferredTimes")}
              onChange={(e) => set({ preferredTimes: e.target.value })}
              onBlur={() => touch("preferredTimes")}
            />
          )}
        </Field>
        <Field
          id={fieldId("notes")}
          label="Anything else?"
          optional
          error={show("notes")}
          hint="How many athletes, ages, team training, or whether you already have gym access."
        >
          {(a11y) => (
            <TextArea
              {...a11y}
              value={value.notes}
              maxLength={GYM_REQUEST_LIMITS.notes}
              invalid={!!show("notes")}
              onChange={(e) => set({ notes: e.target.value })}
              onBlur={() => touch("notes")}
            />
          )}
        </Field>
      </fieldset>

      {/* Spam trap: hidden from people and screen readers; bots fill it in. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
      </div>

      <div className="border-t border-line pt-6">
        <Button type="submit" size="lg" disabled={sending}>
          {sending ? (
            <>
              <Spinner /> Sending…
            </>
          ) : (
            "Send request"
          )}
        </Button>
        <p className="mt-4 text-xs text-fg-subtle">
          This is a request, not a booking. Derrick will confirm whether he can train at that gym and when.
        </p>
      </div>
    </form>
  );
}
