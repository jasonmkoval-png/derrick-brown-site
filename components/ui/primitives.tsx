import type { ReactNode } from "react";

/** Full-width page section with consistent vertical rhythm. */
export function Section({
  id,
  tone = "ink",
  className = "",
  children,
  labelledBy,
}: {
  id?: string;
  tone?: "ink" | "night";
  className?: string;
  children: ReactNode;
  labelledBy?: string;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={`${tone === "night" ? "bg-night" : "bg-ink"} py-20 sm:py-28 lg:py-32 ${className}`}
    >
      <div className="container-site">{children}</div>
    </section>
  );
}

/** Eyebrow + display heading + optional intro paragraph. */
export function SectionHeading({
  id,
  eyebrow,
  title,
  intro,
  align = "left",
}: {
  id?: string;
  eyebrow: string;
  title: ReactNode;
  intro?: ReactNode;
  align?: "left" | "center";
}) {
  const centered = align === "center";
  return (
    <div className={`max-w-2xl ${centered ? "mx-auto text-center" : ""}`}>
      <p className="eyebrow">{eyebrow}</p>
      <h2 id={id} className="display mt-5 text-5xl sm:text-6xl lg:text-7xl">
        {title}
      </h2>
      {intro && <p className="mt-6 text-lg leading-relaxed text-mist">{intro}</p>}
    </div>
  );
}

export function Card({
  className = "",
  highlight = false,
  children,
}: {
  className?: string;
  highlight?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`relative border bg-slate p-7 transition-colors duration-300 sm:p-8 ${
        highlight ? "border-gold/70" : "border-line hover:border-line-strong"
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center bg-gold px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-[0.18em] text-gold-ink">
      {children}
    </span>
  );
}
