import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TestimonialsList } from "@/components/testimonials/TestimonialsList";
import { ButtonLink } from "@/components/ui/Button";
import { SHOWN_TESTIMONIALS } from "@/data/testimonials";
import { BOOK_HREF } from "@/lib/site";

export const metadata: Metadata = {
  title: "Testimonials",
  description: "What athletes and parents say about training with Coach Derrick.",
};

/** Every testimonial, from data/testimonials.ts, in compact cards split into pages. */
export default function TestimonialsPage() {
  // No testimonials yet: this page doesn't exist on the live site.
  if (SHOWN_TESTIMONIALS.length === 0) notFound();

  return (
    <div className="container-site pb-24 pt-28 sm:pt-32">
      <Link
        href="/"
        className="flex w-fit items-center gap-2 text-sm font-medium text-fg-muted transition-colors duration-150 hover:text-fg"
      >
        <span aria-hidden="true">←</span> Back to home
      </Link>

      <p className="eyebrow mt-8">Testimonials</p>
      <h1 className="display mt-4 text-5xl sm:text-6xl">What athletes and parents say</h1>
      <p className="mt-4 text-fg-muted">
        {SHOWN_TESTIMONIALS.length} {SHOWN_TESTIMONIALS.length === 1 ? "testimonial" : "testimonials"}
      </p>

      <div className="mt-12">
        <TestimonialsList testimonials={SHOWN_TESTIMONIALS} />
      </div>

      <div className="mt-16 flex flex-col items-center gap-3 border-t border-line pt-12 text-center">
        <p className="text-lg text-fg-muted">Ready to start your own story?</p>
        <ButtonLink href={BOOK_HREF} size="lg" arrow>
          Book a session
        </ButtonLink>
      </div>
    </div>
  );
}
