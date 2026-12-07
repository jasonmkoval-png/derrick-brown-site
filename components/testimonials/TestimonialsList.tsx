"use client";

import { useRef, useState, type ReactNode } from "react";
import { TestimonialCard } from "@/components/testimonials/TestimonialCard";
import type { Testimonial } from "@/data/testimonials";

/** How many testimonials fit on one page of the all-testimonials list. */
const PER_PAGE = 12;

/**
 * All testimonials, in compact cards, split into pages.
 * Cards flow down in columns (like a Pinterest board), so short and long
 * quotes pack together and more fit on screen.
 */
export function TestimonialsList({ testimonials }: { testimonials: Testimonial[] }) {
  const [page, setPage] = useState(1);
  const topRef = useRef<HTMLDivElement>(null);

  const pageCount = Math.max(1, Math.ceil(testimonials.length / PER_PAGE));
  const start = (page - 1) * PER_PAGE;
  const shown = testimonials.slice(start, start + PER_PAGE);

  const goTo = (p: number) => {
    setPage(p);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div ref={topRef} className="scroll-mt-28">
      <ul className="columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4">
        {shown.map((t, i) => (
          <li key={start + i} className="mb-4 flex break-inside-avoid">
            <TestimonialCard t={t} size="compact" />
          </li>
        ))}
      </ul>

      {pageCount > 1 && (
        <nav aria-label="Testimonial pages" className="mt-10 flex flex-wrap items-center justify-center gap-2">
          <PageButton disabled={page === 1} onClick={() => goTo(page - 1)}>
            <span aria-hidden="true">←</span> Previous
          </PageButton>
          {Array.from({ length: pageCount }, (_, i) => i + 1).map((p) => (
            <PageButton
              key={p}
              current={p === page}
              onClick={() => goTo(p)}
              aria-label={`Page ${p}`}
            >
              {p}
            </PageButton>
          ))}
          <PageButton disabled={page === pageCount} onClick={() => goTo(page + 1)}>
            Next <span aria-hidden="true">→</span>
          </PageButton>
        </nav>
      )}

      {pageCount > 1 && (
        <p className="mt-4 text-center text-sm text-fg-muted">
          Page {page} of {pageCount}
        </p>
      )}
    </div>
  );
}

function PageButton({
  current = false,
  disabled = false,
  onClick,
  children,
  ...rest
}: {
  current?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
  "aria-label"?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-current={current ? "page" : undefined}
      className={`inline-flex h-10 min-w-10 items-center justify-center gap-1 border px-3 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-40 ${
        current ? "border-fg bg-fg text-canvas" : "border-line-strong text-fg hover:border-fg"
      }`}
      {...rest}
    >
      {children}
    </button>
  );
}
