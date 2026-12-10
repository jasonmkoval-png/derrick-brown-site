import Link from "next/link";
import { DbIcon } from "./DbIcon";

/** Wordmark: the DB logo plus the name. */
export function Logo({ onClick }: { onClick?: () => void }) {
  return (
    <Link href="/" onClick={onClick} className="flex items-center gap-3">
      <DbIcon className="h-8 w-8 shrink-0" />
      <span className="display text-xl sm:whitespace-nowrap leading-none tracking-[0.02em]">
        Derrick Brown Basketball
        <span className="sr-only"> home</span>
      </span>
    </Link>
  );
}
