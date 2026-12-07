import type { ReactNode } from "react";

/** Full-width page section with consistent vertical rhythm. */
export function Section({
  id,
  tone = "canvas",
  className = "",
  children,
  labelledBy,
}: {
  id?: string;
  tone?: "canvas" | "alt";
  className?: string;
  children: ReactNode;
  labelledBy?: string;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={`${tone === "alt" ? "bg-canvas-alt" : "bg-canvas"} py-20 sm:py-24 lg:py-32 ${className}`}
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
      <h2 id={id} className="display mt-4 text-5xl sm:text-6xl lg:text-7xl">
        {title}
      </h2>
      {intro && <p className="mt-6 max-w-xl text-lg leading-relaxed text-fg-muted">{intro}</p>}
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
      className={`relative border bg-surface p-7 transition-colors duration-300 sm:p-8 ${
        highlight ? "border-fg" : "border-line hover:border-line-strong"
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center border border-line-strong px-2 py-0.5 text-xs font-medium text-fg">
      {children}
    </span>
  );
}
