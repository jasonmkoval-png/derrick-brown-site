import { ButtonLink } from "@/components/ui/Button";

/** Temporary page body for routes that are built in a later phase. */
export function ComingSoon({ title, phase }: { title: string; phase: string }) {
  return (
    <div className="container-site flex min-h-[70dvh] flex-col justify-center pb-20 pt-36">
      <p className="eyebrow">In progress</p>
      <h1 className="display mt-5 text-6xl sm:text-7xl">{title}</h1>
      <p className="mt-6 max-w-lg text-lg text-fg-muted">
        This page is being built ({phase}).
      </p>
      <div className="mt-10">
        <ButtonLink href="/" variant="secondary">
          Back to home
        </ButtonLink>
      </div>
    </div>
  );
}
