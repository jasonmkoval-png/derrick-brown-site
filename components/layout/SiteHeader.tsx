"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { BOOK_HREF, navItems, type NavItem } from "@/lib/site";
import { ButtonLink } from "@/components/ui/Button";
import { Logo } from "./Logo";

function NavLink({
  item,
  className,
  onClick,
}: {
  item: NavItem;
  className: string;
  onClick?: () => void;
}) {
  const pathname = usePathname();

  // Section links like "/#about": when we're already on the home page, scroll
  // to the section ourselves. Next's router can skip the scroll here (for
  // example when the URL already ends in that #hash), so this makes every
  // click land on the section. From other pages, the normal link takes over.
  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.();
    const [path, hash] = item.href.split("#");
    if (!hash || (path || "/") !== pathname) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const target = document.getElementById(hash);
    if (!target) return;
    e.preventDefault();
    window.history.pushState(null, "", `#${hash}`);
    // Wait two frames so a closing mobile menu can unlock page scrolling first.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => target.scrollIntoView({ behavior: "smooth", block: "start" })),
    );
  };

  const content = (
    <>
      {item.label}
      {item.tag && (
        <span className="ml-2 inline-flex items-center border border-line-strong px-1.5 py-0.5 align-middle font-sans text-[0.625rem] font-semibold uppercase leading-none tracking-[0.12em] text-fg-subtle">
          {item.tag}
        </span>
      )}
    </>
  );

  // THE CODE is a separate static site: use a plain <a> so the browser
  // does a full page load instead of client-side routing.
  if (item.external) {
    return (
      <a href={item.href} className={className} onClick={onClick}>
        {content}
      </a>
    );
  }
  return (
    <Link href={item.href} className={className} onClick={(e) => handleClick(e)}>
      {content}
    </Link>
  );
}

export function SiteHeader({ showBlog }: { showBlog: boolean }) {
  const items = navItems(showBlog);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Solid background once the page scrolls.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the menu on route change (the header stays mounted between pages).
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  // While open: lock page scroll, close on Escape, keep Tab inside the menu.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const toggle = toggleRef.current;
    panelRef.current?.querySelector<HTMLElement>("a")?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggle?.focus();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = [
        toggle,
        ...panelRef.current.querySelectorAll<HTMLElement>("a"),
      ].filter(Boolean) as HTMLElement[];
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Close the menu if the screen grows to desktop width.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 80rem)");
    const onChange = () => mq.matches && setOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const close = () => setOpen(false);
  const solid = scrolled || open;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b bg-canvas transition-colors duration-200 ease-out ${
        solid ? "border-line" : "border-transparent"
      }`}
    >
      <div className="container-site flex h-16 items-center justify-between gap-4">
        <Logo onClick={close} />

        {/* Desktop nav */}
        <nav aria-label="Main" className="hidden xl:block">
          <ul className="flex items-center gap-7">
            {items.map((item) => (
              <li key={item.label}>
                <NavLink
                  item={item}
                  className="whitespace-nowrap py-2 text-sm text-fg-muted transition-colors duration-150 hover:text-fg"
                />
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          {/* Book button is always visible, on every screen size. */}
          <ButtonLink href={BOOK_HREF} size="sm" onClick={close}>
            <span>
              Book<span className="hidden sm:inline"> a session</span>
            </span>
          </ButtonLink>

          <button
            ref={toggleRef}
            type="button"
            className="relative grid h-10 w-10 place-items-center text-fg xl:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            <span aria-hidden="true" className="relative block h-3.5 w-6">
              <span
                className={`absolute left-0 block h-[1.5px] w-6 bg-current transition-transform duration-300 ease-out ${
                  open ? "top-1.5 rotate-45" : "top-0"
                }`}
              />
              <span
                className={`absolute left-0 top-1.5 block h-[1.5px] w-6 bg-current transition-opacity duration-200 ${
                  open ? "opacity-0" : "opacity-100"
                }`}
              />
              <span
                className={`absolute left-0 block h-[1.5px] w-6 bg-current transition-transform duration-300 ease-out ${
                  open ? "top-1.5 -rotate-45" : "top-3"
                }`}
              />
            </span>
          </button>
        </div>
      </div>

      {/* Mobile menu panel */}
      <div
        id="mobile-menu"
        ref={panelRef}
        hidden={!open}
        className="h-[calc(100dvh-4rem)] overflow-y-auto border-t border-line bg-canvas xl:hidden"
      >
        <nav aria-label="Mobile" className="container-site flex h-full flex-col py-8">
          <ul className="flex flex-col">
            {items.map((item) => (
              <li key={item.label} className="border-b border-line">
                <NavLink
                  item={item}
                  onClick={close}
                  className="display flex items-center justify-between py-5 text-4xl transition-colors duration-150 hover:text-fg-muted"
                />
              </li>
            ))}
          </ul>
          <ButtonLink href={BOOK_HREF} size="lg" arrow className="mt-10 w-full shrink-0" onClick={close}>
            Book a session
          </ButtonLink>
        </nav>
      </div>
    </header>
  );
}
