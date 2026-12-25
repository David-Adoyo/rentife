"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CaretDown, List, X } from "@phosphor-icons/react";
import { Logo } from "./Logo";
import { nav } from "@/content/site";

export function Header() {
  const [mobile, setMobile] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => { setMobile(false); setOpen(null); }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setMobile(false); setOpen(null); } };
    const onClick = (e: MouseEvent) => { if (navRef.current && !navRef.current.contains(e.target as Node)) setOpen(null); };
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobile ? "hidden" : "";
  }, [mobile]);

  const isActive = (href: string, items?: { href: string }[]) =>
    [href, ...(items?.map((i) => i.href.split("#")[0]) ?? [])].some((h) => pathname === h || pathname.startsWith(`${h}/`));

  // No backdrop blur while the mobile menu is open: a blur would trap the fixed menu inside the header bar.
  return (
    <header className={`sticky top-0 z-50 border-b transition-colors duration-200 ${mobile ? "border-line bg-cream-100" : scrolled ? "border-line bg-cream-100/90 backdrop-blur-md" : "border-transparent bg-cream-100"}`}>
      <a href="#main" className="sr-only rounded-lg bg-white px-4 py-2 font-semibold focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50">
        Skip to main content
      </a>
      <nav ref={navRef} aria-label="Main" className="container-x flex h-16 items-center justify-between gap-6 lg:h-[72px]">
        <Logo />
        <ul className="hidden items-center gap-0.5 lg:flex">
          {nav.map((item) => (
            <li key={item.label} className="relative">
              {item.items ? (
                <>
                  <button
                    type="button"
                    aria-expanded={open === item.label}
                    aria-controls={`menu-${item.label}`}
                    onClick={() => setOpen(open === item.label ? null : item.label)}
                    className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[0.9375rem] font-medium transition-colors hover:bg-white hover:text-plum-800 ${isActive(item.href, item.items) ? "text-plum-800" : "text-ink-900"}`}
                  >
                    {item.label}
                    <CaretDown size={13} weight="bold" className={`transition-transform ${open === item.label ? "rotate-180" : ""}`} aria-hidden />
                  </button>
                  {open === item.label && (
                    <div id={`menu-${item.label}`} className="animate-rise absolute left-1/2 top-full mt-2 w-[22rem] -translate-x-1/2 rounded-2xl border border-line bg-white p-2 shadow-float">
                      <ul>
                        {item.items.map((m) => (
                          <li key={m.href}>
                            <Link href={m.href} className="block rounded-xl px-4 py-3 hover:bg-cream-100">
                              <span className="block font-semibold text-ink-900">{m.label}</span>
                              <span className="mt-0.5 block text-sm text-ink-600">{m.description}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : (
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={`block rounded-lg px-3.5 py-2 text-[0.9375rem] font-medium transition-colors hover:bg-white hover:text-plum-800 ${isActive(item.href) ? "text-plum-800" : "text-ink-900"}`}
                >
                  {item.label}
                </Link>
              )}
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-2">
          <Link href="/login" className="hidden rounded-lg px-3.5 py-2 text-[0.9375rem] font-medium hover:bg-white hover:text-plum-800 lg:inline-flex">
            Sign in
          </Link>
          <Link href="/book-setup" className="btn btn-primary hidden sm:inline-flex">
            Book a free setup
          </Link>
          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-ink-900/15 bg-white lg:hidden"
            aria-label={mobile ? "Close menu" : "Open menu"}
            aria-expanded={mobile}
            aria-controls="mobile-menu"
            onClick={() => setMobile(!mobile)}
          >
            {mobile ? <X size={20} /> : <List size={20} />}
          </button>
        </div>
      </nav>

      {mobile && (
        <div id="mobile-menu" className="fixed inset-x-0 bottom-0 top-16 overflow-y-auto bg-cream-100 px-4 pb-10 pt-2 lg:hidden">
          <div className="space-y-6">
            {nav.map((item) => (
              <div key={item.label}>
                {item.items ? (
                  <>
                    <p className="px-1 text-xs font-bold uppercase tracking-[0.12em] text-ink-600">{item.label}</p>
                    <ul className="mt-2 divide-y divide-line rounded-2xl border border-line bg-white px-4">
                      {item.items.map((m) => (
                        <li key={m.href}>
                          <Link href={m.href} className="flex min-h-14 flex-col justify-center py-2.5">
                            <span className="font-semibold">{m.label}</span>
                            <span className="text-sm text-ink-600">{m.description}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <Link href={item.href} className="flex min-h-14 items-center justify-between rounded-2xl border border-line bg-white px-4 text-lg font-semibold">
                    {item.label}
                  </Link>
                )}
              </div>
            ))}
            <div className="grid gap-3 sm:grid-cols-2">
              <Link href="/login" className="btn btn-outline btn-lg w-full">Sign in</Link>
              <Link href="/book-setup" className="btn btn-primary btn-lg w-full">Book a free setup</Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
