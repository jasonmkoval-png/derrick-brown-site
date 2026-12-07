import Link from "next/link";

/** Wordmark. TODO: replace with Derrick's logo file if he has one. */
export function Logo({ onClick }: { onClick?: () => void }) {
  return (
    <Link
      href="/"
      onClick={onClick}
      className="group flex items-center gap-3"
    >
      <span
        aria-hidden="true"
        className="grid h-9 w-9 place-items-center border border-gold/60 font-display text-lg font-bold text-gold transition-colors duration-300 group-hover:bg-gold group-hover:text-gold-ink"
      >
        CD
      </span>
      <span className="display text-[1.35rem] leading-none tracking-[0.06em]">
        Coach <span className="text-gold">Derrick</span>
        <span className="sr-only"> home</span>
      </span>
    </Link>
  );
}
