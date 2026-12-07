import Link from "next/link";
import { BOOK_HREF, NAV_ITEMS, SITE } from "@/lib/site";
import { Logo } from "./Logo";

/** Cached so the current year is read once per build, as Next 16 requires. */
async function CopyrightYear() {
  "use cache";
  return <>{new Date().getFullYear()}</>;
}

const linkClass = "text-fg-muted transition-colors duration-150 hover:text-fg";

export function SiteFooter() {
  return (
    <footer className="on-dark border-t border-line">
      <div className="container-site grid gap-12 py-16 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-6 max-w-xs text-sm leading-relaxed text-fg-muted">
            In-person basketball skills training in {SITE.region}.
          </p>
          <p className="display mt-6 text-2xl">{SITE.tagline}</p>
        </div>

        <nav aria-label="Footer">
          <h2 className="text-sm text-fg-subtle">Explore</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {NAV_ITEMS.map((item) => (
              <li key={item.label}>
                {item.external ? (
                  <a href={item.href} className={linkClass}>
                    {item.label}
                  </a>
                ) : (
                  <Link href={item.href} className={linkClass}>
                    {item.label}
                  </Link>
                )}
              </li>
            ))}
            <li>
              <Link href="/account" className={linkClass}>
                My account
              </Link>
            </li>
            <li>
              <Link href={BOOK_HREF} className="font-medium text-fg underline decoration-line-strong underline-offset-4 transition-colors duration-150 hover:decoration-fg">
                Book a session
              </Link>
            </li>
          </ul>
        </nav>

        <div>
          <h2 className="text-sm text-fg-subtle">Contact</h2>
          {/* TODO: Derrick's email/phone/Instagram */}
          <p className="mt-4 text-sm text-fg-muted">Email, phone and Instagram coming soon</p>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="container-site flex flex-col gap-2 py-6 text-xs text-fg-subtle sm:flex-row sm:items-center sm:justify-between">
          <p>© <CopyrightYear /> Coach Derrick. All rights reserved.</p>
          <p>Boise · Meridian · Idaho</p>
        </div>
      </div>
    </footer>
  );
}
