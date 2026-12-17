import Link from "next/link";
import { useId } from "react";
import { SITE } from "@/lib/site";
import { LOGO_BALL, LOGO_FRAME, LOGO_GRADIENT, LOGO_LETTERS, LOGO_SILVER, LOGO_VIEWBOX } from "./logo-art";

/** The logo, linking home. It already contains the name, so there is no text beside it. */
export function Logo({ onClick, className = "h-12" }: { onClick?: () => void; className?: string }) {
  const gradientId = useId();
  const { x, y, width, height } = LOGO_VIEWBOX;
  const { stops, ...direction } = LOGO_GRADIENT;
  return (
    <Link href="/" onClick={onClick} className="inline-block shrink-0">
      <svg viewBox={`${x} ${y} ${width} ${height}`} aria-hidden="true" className={`block w-auto ${className}`}>
        <defs>
          <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" {...direction}>
            {stops.map((s) => (
              <stop key={s.offset} offset={s.offset} stopColor={s.color} />
            ))}
          </linearGradient>
        </defs>
        <path fill={`url(#${gradientId})`} fillRule="evenodd" d={LOGO_BALL} />
        <path fill={LOGO_SILVER} d={LOGO_FRAME} />
        <path fill="#fff" fillRule="evenodd" d={LOGO_LETTERS} />
      </svg>
      <span className="sr-only">{SITE.name} home</span>
    </Link>
  );
}
