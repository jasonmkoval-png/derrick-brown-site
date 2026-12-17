import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { SHOWN_POLICIES } from "@/data/policies";
import { getSettings } from "@/lib/data";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Booking Policies",
  description: `Payments, refunds, cancellations and the liability waiver for training with ${SITE.name}.`,
};

/** The cancellation notice from the admin Settings tab (cached for a few minutes). */
async function noticeHours(): Promise<number> {
  "use cache";
  cacheLife("minutes");
  try {
    return (await getSettings()).minNoticeHours;
  } catch {
    return 24;
  }
}

/** Booking policies from data/policies.ts. Customers agree to these before paying. */
export default async function PoliciesPage() {
  const hours = String(await noticeHours());

  return (
    <div className="container-site pb-24 pt-28 sm:pt-32">
      <Link
        href="/"
        className="flex w-fit items-center gap-2 text-sm font-medium text-fg-muted transition-colors duration-150 hover:text-fg"
      >
        <span aria-hidden="true">←</span> Back to home
      </Link>

      <div className="max-w-3xl">
        <p className="eyebrow mt-8">Policies</p>
        <h1 className="display mt-4 text-5xl sm:text-6xl">Booking policies</h1>
        <p className="mt-4 text-lg text-fg-muted">
          By booking a session, you agree to the policies below.
        </p>

        <div className="mt-12 space-y-12">
          {SHOWN_POLICIES.map((section) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-h`} className="scroll-mt-28">
              <h2 id={`${section.id}-h`} className="display text-3xl">
                {section.heading}
              </h2>
              <div className="mt-4 space-y-4 leading-relaxed text-fg-muted">
                {section.paragraphs
                  .filter((t) => t.trim() !== "")
                  .map((t, i) => (
                    <p key={i}>{t.replaceAll("{noticeHours}", hours)}</p>
                  ))}
              </div>
            </section>
          ))}
        </div>

        <p className="mt-16 border-t border-line pt-8 text-sm text-fg-subtle">
          Questions about these policies?{" "}
          <Link href="/#contact" className="underline underline-offset-4 hover:text-fg">
            Contact Derrick
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
