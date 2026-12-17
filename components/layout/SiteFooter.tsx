import Link from "next/link";
import { BOOK_HREF, navItems, SITE } from "@/lib/site";
import { AdminLink } from "./AdminLink";
import { Logo } from "./Logo";

/** Cached so the current year is read once per build, as Next 16 requires. */
async function CopyrightYear() {
  "use cache";
  return <>{new Date().getFullYear()}</>;
}

const linkClass = "text-fg-muted transition-colors duration-150 hover:text-fg";

export function SiteFooter({ showBlog }: { showBlog: boolean }) {
  return (
    <footer className="border-t border-accent bg-canvas">
      <div className="container-site grid gap-12 py-16 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo className="h-20" />
          <p className="mt-6 max-w-xs text-sm leading-relaxed text-fg-muted">
            In-person basketball skills training in {SITE.region}.
          </p>
          {SITE.tagline && <p className="display mt-6 text-2xl">{SITE.tagline}</p>}
        </div>

        <nav aria-label="Footer">
          <h2 className="text-sm text-fg-subtle">Explore</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {navItems(showBlog).map((item) => (
              <li key={item.label}>
                {item.external ? (
                  <a href={item.href} className={linkClass}>
                    {item.label}
                    {item.tag && <span className="text-fg-subtle"> ({item.tag.toLowerCase()})</span>}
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
              <Link href="/policies" className={linkClass}>
                Booking policies
              </Link>
            </li>
            <li>
              <Link href={BOOK_HREF} className="font-medium text-fg underline decoration-line-strong underline-offset-4 transition-colors duration-150 hover:decoration-fg">
                Book a session
              </Link>
            </li>
          </ul>
        </nav>

        <div id="contact">
          <h2 className="text-sm text-fg-subtle">Contact</h2>
          <ul className="mt-4 space-y-3 text-sm">
            <li>
              <a href="tel:+19255483582" className={linkClass}>
                (925) 548-3582
              </a>
            </li>
            <li>
              <a href="mailto:apttmh.db@gmail.com" className={`${linkClass} break-all`}>
                apttmh.db@gmail.com
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="container-site flex flex-col gap-2 py-6 text-xs text-fg-subtle sm:flex-row sm:items-center sm:justify-between">
          <p>
            © <CopyrightYear /> Derrick Brown. All rights reserved.
            <span className="mx-2" aria-hidden="true">·</span>
            Site by{" "}
            <a
              href="https://github.com/jasonmkoval-png"
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-line-strong underline-offset-4 transition-colors duration-150 hover:text-fg"
            >
              Jason Koval
            </a>
            <span className="mx-2" aria-hidden="true">·</span>
            <AdminLink className="underline decoration-line-strong underline-offset-4 transition-colors duration-150 hover:text-fg" />
          </p>
          <p>Boise · Meridian · Kuna · Idaho</p>
        </div>
      </div>
    </footer>
  );
}
