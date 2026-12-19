"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent,
} from "react";
import {
  BOOK_HREF,
  NAV_STANDALONE,
  navContext,
  navGroups,
  navLinks,
  type NavGroup,
  type NavItem,
} from "@/lib/site";
import { ButtonLink } from "@/components/ui/Button";
import { Logo } from "./Logo";

/** Width at which the desktop header replaces the ☰ menu (Tailwind's lg). */
const DESKTOP_QUERY = "(min-width: 64rem)";

/** How long the mouse can be away from a menu before it closes, in ms. */
const HOVER_CLOSE_DELAY = 150;

function NavLink({
  item,
  className,
  onClick,
  onKeyDown,
}: {
  item: NavItem;
  className: string;
  onClick?: () => void;
  onKeyDown?: (e: ReactKeyboardEvent<HTMLAnchorElement>) => void;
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
      <a href={item.href} className={className} onClick={onClick} onKeyDown={onKeyDown}>
        {content}
      </a>
    );
  }
  return (
    <Link href={item.href} className={className} onClick={(e) => handleClick(e)} onKeyDown={onKeyDown}>
      {content}
    </Link>
  );
}

/**
 * The home-page section in the middle of the screen (its id), or null.
 * Used to underline the menu that section belongs to.
 */
function useSectionInView(enabled: boolean) {
  const [section, setSection] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.4;
      let found: string | null = null;
      for (const el of document.querySelectorAll<HTMLElement>("main section")) {
        const r = el.getBoundingClientRect();
        if (r.top <= line && r.bottom > line) {
          found = el.id || null;
          break;
        }
      }
      setSection(found);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [enabled]);

  return enabled ? section : null;
}

/** True when the visitor is on one of the group's pages or home-page sections. */
function groupIsCurrent(group: NavGroup, pathname: string, section: string | null) {
  return group.items.some((item) => {
    if (item.external) return false;
    const [path, hash] = item.href.split("#");
    if (hash) return (path || "/") === pathname && hash === section;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  });
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 12 12"
      className={`h-2.5 w-2.5 transition-transform duration-150 ease-out ${open ? "rotate-180" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <path d="M2.5 4.5 6 8l3.5-3.5" />
    </svg>
  );
}

/** Header link look; `on` (menu open or current page) makes the text white. */
const desktopLinkClass = (on: boolean) =>
  `relative whitespace-nowrap py-2 text-[0.8125rem] font-medium uppercase tracking-[0.12em] transition-colors duration-150 hover:text-fg ${
    on ? "text-fg" : "text-fg-muted"
  }`;

/** Silver underline under a menu title; `on` shows it. */
const underline = (on: boolean) =>
  `after:absolute after:inset-x-0 after:bottom-0 after:h-px after:origin-left after:bg-silver after:transition-transform after:duration-150 after:ease-out ${
    on ? "after:scale-x-100" : "after:scale-x-0"
  }`;

function DesktopMenu({
  group,
  id,
  open,
  current,
  onOpen,
  onClose,
  onToggle,
}: {
  group: NavGroup;
  id: string;
  open: boolean;
  current: boolean;
  onOpen: () => void;
  onClose: () => void;
  onToggle: () => void;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  // When the mouse opened the menu just before a click, the click keeps it
  // open instead of toggling it straight back closed.
  const hoverOpenedAt = useRef(0);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  const links = () => [...(panelRef.current?.querySelectorAll<HTMLElement>("a") ?? [])];
  const focusLink = (index: number) => {
    const all = links();
    all[(index + all.length) % all.length]?.focus();
  };

  // Escape closes the menu and puts focus back on its title.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      onClose();
      buttonRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Link to focus once the menu has opened (set by the arrow keys).
  const focusOnOpen = useRef<number | null>(null);
  useEffect(() => {
    if (!open || focusOnOpen.current === null) return;
    const all = [...(panelRef.current?.querySelectorAll<HTMLElement>("a") ?? [])];
    all.at(focusOnOpen.current)?.focus();
    focusOnOpen.current = null;
  }, [open]);

  const onButtonKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const index = e.key === "ArrowDown" ? 0 : -1;
      if (open) focusLink(index);
      else {
        focusOnOpen.current = index;
        onOpen();
      }
    }
  };

  const onLinkKeyDown = (e: ReactKeyboardEvent<HTMLAnchorElement>) => {
    const all = links();
    const i = all.indexOf(e.currentTarget);
    const moves: Record<string, number> = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: -1 };
    if (e.key in moves) {
      e.preventDefault();
      focusLink(moves[e.key]);
    }
  };

  return (
    <div
      className="relative"
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        window.clearTimeout(closeTimer.current);
        if (!open) hoverOpenedAt.current = Date.now();
        onOpen();
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== "mouse") return;
        closeTimer.current = window.setTimeout(onClose, HOVER_CLOSE_DELAY);
      }}
      onBlur={(e) => {
        // Tabbing out of the menu closes it. (Clicks outside are handled by
        // the header, since a click on plain page text doesn't move focus.)
        const next = e.relatedTarget as Node | null;
        if (next && !e.currentTarget.contains(next)) onClose();
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          // The mouse arrived and clicked at once: it means "open", not "toggle".
          if (Date.now() - hoverOpenedAt.current < 600) onOpen();
          else onToggle();
        }}
        onKeyDown={onButtonKeyDown}
        className={`${desktopLinkClass(open || current)} ${underline(open || current)} inline-flex items-center gap-1.5`}
      >
        {group.title}
        <Chevron open={open} />
      </button>

      {/* pt-3 bridges the gap under the title, so moving the mouse down
          into the menu doesn't count as leaving it. */}
      <div
        id={id}
        ref={panelRef}
        className={`absolute left-1/2 top-full z-10 -translate-x-1/2 pt-3 duration-150 ease-out ${
          // Visible straight away on open (so links can take focus); on close,
          // stay visible until the fade-out ends.
          open
            ? "visible translate-y-0 opacity-100 transition-[opacity,translate]"
            : "invisible -translate-y-1 opacity-0 transition-[opacity,translate,visibility]"
        }`}
      >
        <ul className="min-w-56 border border-line-strong bg-surface py-2 shadow-[0_16px_40px_rgb(0_0_0/0.6)]">
          {group.items.map((item) => (
            <li key={item.href}>
              <NavLink
                item={item}
                onClick={onClose}
                onKeyDown={onLinkKeyDown}
                className="flex items-center whitespace-nowrap px-5 py-2.5 text-sm text-fg-muted transition-colors duration-150 hover:bg-surface-raised hover:text-fg focus-visible:bg-surface-raised focus-visible:text-fg"
              />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function SiteHeader({ showBlog }: { showBlog: boolean }) {
  const ctx = navContext(showBlog);
  const groups = navGroups(ctx);
  const standalone = navLinks(NAV_STANDALONE, ctx);

  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState<number | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const section = useSectionInView(pathname === "/");
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const desktopNavRef = useRef<HTMLElement>(null);

  // Solid background once the page scrolls.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close menus on route change (the header stays mounted between pages).
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
    setMenu(null);
  }

  // A click or tap anywhere outside the desktop nav closes its open menu.
  useEffect(() => {
    if (menu === null) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!desktopNavRef.current?.contains(e.target as Node)) setMenu(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [menu]);

  // Mobile menu, while open: lock page scroll, close on Escape, keep Tab inside the menu.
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

  // Switching between phone and desktop layouts closes whichever menu is open.
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY);
    const onChange = () => (mq.matches ? setOpen(false) : setMenu(null));
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const close = () => {
    setOpen(false);
    setMenu(null);
  };
  const closeMenu = () => setMenu(null);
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
        <nav ref={desktopNavRef} aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-8">
            {groups.map((group, i) => (
              <li key={group.title}>
                <DesktopMenu
                  group={group}
                  id={`nav-menu-${i}`}
                  open={menu === i}
                  current={groupIsCurrent(group, pathname, section)}
                  onOpen={() => setMenu(i)}
                  onClose={() => setMenu((m) => (m === i ? null : m))}
                  onToggle={() => setMenu((m) => (m === i ? null : i))}
                />
              </li>
            ))}
            {standalone.map((item) => (
              <li key={item.href}>
                <NavLink
                  item={item}
                  onClick={closeMenu}
                  className={`${desktopLinkClass(pathname === item.href)} block ${underline(pathname === item.href)}`}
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
            className="relative grid h-10 w-10 place-items-center text-fg lg:hidden"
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
        className="h-[calc(100dvh-4rem)] overflow-y-auto border-t border-line bg-canvas lg:hidden"
      >
        <nav aria-label="Mobile" className="container-site flex min-h-full flex-col py-8">
          {groups.map((group, i) => (
            <div key={group.title} role="group" aria-labelledby={`mobile-nav-${i}`} className={i > 0 ? "mt-8" : ""}>
              <p
                id={`mobile-nav-${i}`}
                className="text-xs font-semibold uppercase tracking-[0.16em] text-accent"
              >
                {group.title}
              </p>
              <ul className="mt-2 flex flex-col">
                {group.items.map((item) => (
                  <li key={item.href} className="border-b border-line">
                    <NavLink
                      item={item}
                      onClick={close}
                      className="display flex items-center justify-between py-3.5 text-3xl transition-colors duration-150 hover:text-fg-muted"
                    />
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {standalone.length > 0 && (
            <ul className="mt-8 flex flex-col">
              {standalone.map((item) => (
                <li key={item.href} className="border-b border-line">
                  <NavLink
                    item={item}
                    onClick={close}
                    className="display flex items-center justify-between py-3.5 text-3xl transition-colors duration-150 hover:text-fg-muted"
                  />
                </li>
              ))}
            </ul>
          )}
          <ButtonLink href={BOOK_HREF} size="lg" arrow className="mt-10 w-full shrink-0" onClick={close}>
            Book a session
          </ButtonLink>
        </nav>
      </div>
    </header>
  );
}
