"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";

/** Shown if a page crashes. The header and footer stay in place. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // TODO: send to an error-tracking service (e.g. Sentry) once the site is live.
    console.error(error);
  }, [error]);

  return (
    <div className="container-site flex min-h-[70dvh] flex-col justify-center pb-20 pt-36">
      <p className="eyebrow">Something went wrong</p>
      <h1 className="display mt-5 text-6xl sm:text-7xl">
        Let&rsquo;s run that <span className="text-primary">back</span>
      </h1>
      <p className="mt-6 max-w-md text-lg text-fg-muted">
        This page hit an unexpected error. Nothing was charged. Please try again.
      </p>
      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <Button onClick={() => retry()}>Try again</Button>
        <ButtonLink href="/" variant="secondary">
          Back to home
        </ButtonLink>
      </div>
    </div>
  );
}
