import Link from "next/link";

/** Wordmark: a solid square mark plus the name. TODO: replace with Derrick's logo file if he has one. */
export function Logo({ onClick }: { onClick?: () => void }) {
  return (
    <Link href="/" onClick={onClick} className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className="grid h-8 w-8 place-items-center bg-fg font-display text-base font-semibold leading-none text-canvas"
      >
        DB
      </span>
      <span className="display text-xl sm:whitespace-nowrap leading-none tracking-[0.02em]">
        Derrick Brown Basketball
        <span className="sr-only"> home</span>
      </span>
    </Link>
  );
}
