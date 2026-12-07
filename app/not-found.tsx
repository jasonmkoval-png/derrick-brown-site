import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/Button";
import { CourtArt } from "@/components/ui/CourtArt";
import { BOOK_HREF } from "@/lib/site";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <section className="relative isolate overflow-hidden">
      <CourtArt className="absolute -right-24 top-16 -z-10 h-[34rem] w-[36rem] text-fg/[0.05]" />
      <div className="container-site flex min-h-[75dvh] flex-col justify-center pb-20 pt-36">
        <p className="eyebrow">404</p>
        <h1 className="display mt-5 text-6xl sm:text-8xl">
          Out of <span className="text-primary">bounds</span>
        </h1>
        <p className="mt-6 max-w-md text-lg text-fg-muted">That page doesn&rsquo;t exist or has moved.</p>
        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/" variant="secondary">
            Back to home
          </ButtonLink>
          <ButtonLink href={BOOK_HREF} arrow>
            Book a Session
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
