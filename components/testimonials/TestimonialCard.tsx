import type { Testimonial } from "@/data/testimonials";

/**
 * One testimonial: quote mark, the quote, then who said it.
 * size="compact" is a smaller version used on the all-testimonials page.
 */
export function TestimonialCard({ t, size = "regular" }: { t: Testimonial; size?: "regular" | "compact" }) {
  const compact = size === "compact";
  return (
    <figure
      className={`relative flex w-full flex-col border border-line bg-canvas ${compact ? "p-5" : "p-7 sm:p-8"}`}
    >
      <span
        aria-hidden="true"
        className={`display leading-none text-fg-subtle ${compact ? "text-4xl" : "text-6xl"}`}
      >
        &ldquo;
      </span>
      <blockquote
        className={`flex-1 leading-relaxed text-fg ${compact ? "mt-1 text-[0.9375rem]" : "mt-2 text-lg"}`}
      >
        <p>{t.quote}</p>
      </blockquote>
      <figcaption className={`border-t border-line ${compact ? "mt-5 pt-4 text-sm" : "mt-8 pt-5"}`}>
        <p className="font-medium">{t.name}</p>
        {t.role && <p className={`mt-1 text-fg-muted ${compact ? "text-xs" : "text-sm"}`}>{t.role}</p>}
      </figcaption>
    </figure>
  );
}
