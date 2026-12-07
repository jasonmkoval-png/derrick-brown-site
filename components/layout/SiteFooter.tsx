import Link from "next/link";
import { BOOK_HREF, NAV_ITEMS, SITE } from "@/lib/site";
import { Logo } from "./Logo";

/** Cached so the current year is read once per build, as Next 16 requires. */
async function CopyrightYear() {
  "use cache";
  return <>{new Date().getFullYear()}</>;
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-ink">
      <div className="container-site grid gap-12 py-16 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-mist">
            In-person basketball skills training in {SITE.region}.
          </p>
          <p className="display mt-6 text-2xl text-gold">{SITE.tagline}</p>
        </div>

        <nav aria-label="Footer">
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-fog">Explore</h2>
          <ul className="mt-5 space-y-3 text-sm">
            {NAV_ITEMS.map((item) => (
              <li key={item.label}>
                {item.external ? (
                  <a href={item.href} className="text-mist transition-colors hover:text-chalk">
                    {item.label}
                  </a>
                ) : (
                  <Link href={item.href} className="text-mist transition-colors hover:text-chalk">
                    {item.label}
                  </Link>
                )}
              </li>
            ))}
            <li>
              <Link href="/account" className="text-mist transition-colors hover:text-chalk">
                My account
              </Link>
            </li>
            <li>
              <Link href={BOOK_HREF} className="text-gold transition-colors hover:text-gold-bright">
                Book a Session
              </Link>
            </li>
          </ul>
        </nav>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-fog">Contact</h2>
          {/* TODO: Derrick's email/phone/Instagram */}
          <ul className="mt-5 space-y-3 text-sm text-mist">
            <li>Email — coming soon</li>
            <li>Phone — coming soon</li>
            <li>Instagram — coming soon</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="container-site flex flex-col gap-2 py-6 text-xs text-fog sm:flex-row sm:items-center sm:justify-between">
          <p>© <CopyrightYear /> Coach Derrick. All rights reserved.</p>
          <p>Boise · Meridian · Idaho</p>
        </div>
      </div>
    </footer>
  );
}
