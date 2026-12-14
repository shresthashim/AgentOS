"use client";

import { ArrowRight, Menu, X } from "lucide-react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Wordmark } from "@/components/brand";
import { ThemeToggle } from "@/components/theme";
import { APP_URL } from "@/lib/site";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion-safe";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#templates", label: "Templates" },
  { href: "#teams", label: "Use cases" },
  { href: "#faq", label: "FAQ" },
];

const EASE = [0.22, 1, 0.36, 1] as const;

/** The section under the reading line (40% down the window), or null above the first. */
function currentSection(): string | null {
  const line = window.innerHeight * 0.4;
  let found: string | null = null;
  for (const link of LINKS) {
    const el = document.querySelector(link.href);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.top <= line && rect.bottom > line) found = link.href;
  }
  return found;
}

/**
 * Open and see-through over the hero; once the page moves, it gathers into a
 * floating glass bar lit along its top edge. A soft highlight follows the
 * pointer across the links and rests on the section being read.
 */
export function SiteNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const reduced = useReducedMotionSafe();

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setScrolled(window.scrollY > 8);
      setActive(currentSection());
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
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  const compact = scrolled || open;
  const pill = hovered ?? active;
  const spring = reduced ? { duration: 0 } : { type: "spring" as const, stiffness: 420, damping: 36 };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-[padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        compact ? "pt-2.5 sm:pt-3" : "pt-0"
      }`}
    >
      <div className="wrap relative">
        <div
          className={`relative border transition-[background-color,border-color,box-shadow,border-radius,padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            compact
              ? "glass bg-[color-mix(in_srgb,var(--canvas)_86%,transparent)] rounded-[1.25rem] border-line px-2 pl-3.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.07),0_20px_44px_-26px_rgb(var(--shadow)/0.85)] sm:rounded-full sm:pl-4"
              : "rounded-none border-transparent px-0"
          }`}
        >
          {/* A hairline of light along the bar's top edge. */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-10 -top-px h-px bg-[linear-gradient(90deg,transparent,color-mix(in_srgb,var(--cobalt-ink)_55%,transparent),transparent)] transition-opacity duration-500 ${
              compact ? "opacity-100" : "opacity-0"
            }`}
          />
          <nav
            aria-label="Main"
            className={`flex items-center justify-between gap-6 transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${compact ? "h-14" : "h-16"}`}
          >
            <a href="#top" className="rounded-lg" aria-label="AgentOS, back to top">
              <Wordmark />
            </a>

            <LayoutGroup id="nav">
              <ul className="hidden items-center gap-0.5 lg:flex" onMouseLeave={() => setHovered(null)}>
                {LINKS.map((link) => {
                  const current = active === link.href;
                  return (
                    <li key={link.href}>
                      <a
                        href={link.href}
                        aria-current={current ? "location" : undefined}
                        onMouseEnter={() => setHovered(link.href)}
                        onFocus={() => setHovered(link.href)}
                        onBlur={() => setHovered(null)}
                        className={`relative block rounded-full px-3.5 py-2 text-[15px] transition-colors duration-200 ${
                          current || hovered === link.href ? "text-ink" : "text-ink-muted"
                        }`}
                      >
                        {pill === link.href ? (
                          <motion.span
                            layoutId="nav-pill"
                            transition={spring}
                            aria-hidden="true"
                            className="absolute inset-0 -z-10 rounded-full border border-line bg-[color-mix(in_srgb,var(--ink)_6%,transparent)] shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]"
                          />
                        ) : null}
                        {link.label}
                        {current ? (
                          <motion.span
                            layoutId="nav-dot"
                            transition={spring}
                            aria-hidden="true"
                            className="absolute bottom-0.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-cobalt-ink"
                          />
                        ) : null}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </LayoutGroup>

            <div className="flex items-center gap-1 sm:gap-1.5">
              <ThemeToggle className="rounded-full!" />
              <a
                href={APP_URL}
                className="hidden rounded-full px-3.5 py-2 text-[15px] font-medium text-ink-muted transition-colors hover:text-ink sm:inline"
              >
                Sign in
              </a>
              <a href={APP_URL} className="group btn btn-primary hidden h-10 gap-1.5 rounded-full pl-4 pr-3.5 text-[15px] sm:inline-flex">
                Get started
                <ArrowRight size={16} aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-0.5" />
              </a>
              <button
                ref={toggle}
                type="button"
                aria-expanded={open}
                aria-controls="mobile-menu"
                onClick={() => setOpen((value) => !value)}
                className="inline-flex size-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-surface lg:hidden"
              >
                {open ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
                <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
              </button>
            </div>
          </nav>
        </div>

        <AnimatePresence>
          {open ? (
            <motion.div
              id="mobile-menu"
              initial={reduced ? false : { opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.16 } }}
              transition={{ duration: 0.28, ease: EASE }}
              className="absolute inset-x-[clamp(1.25rem,4vw,3rem)] top-full bg-[color-mix(in_srgb,var(--canvas)_95%,transparent)] backdrop-blur-xl mt-2 origin-top rounded-[1.5rem] border border-line p-2 shadow-[inset_0_1px_0_rgb(255_255_255/0.07),0_30px_60px_-30px_rgb(var(--shadow)/0.9)] lg:hidden"
            >
              <ul className="flex flex-col">
                {LINKS.map((link, i) => (
                  <motion.li
                    key={link.href}
                    initial={reduced ? false : { opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: reduced ? 0 : 0.04 + i * 0.035, duration: 0.24, ease: EASE }}
                  >
                    <a
                      href={link.href}
                      onClick={() => setOpen(false)}
                      aria-current={active === link.href ? "location" : undefined}
                      className={`flex items-center justify-between rounded-xl px-4 py-3.5 text-lg transition-colors hover:bg-[color-mix(in_srgb,var(--ink)_5%,transparent)] ${
                        active === link.href ? "text-ink" : "text-ink-muted"
                      }`}
                    >
                      {link.label}
                      {active === link.href ? <span aria-hidden="true" className="size-1.5 rounded-full bg-cobalt-ink" /> : null}
                    </a>
                  </motion.li>
                ))}
                <li className="mt-2 flex gap-2 border-t border-line p-2 pt-4">
                  <a href={APP_URL} className="btn btn-secondary rounded-full">
                    Sign in
                  </a>
                  <a href={APP_URL} className="btn btn-primary flex-1 rounded-full">
                    Get started
                  </a>
                </li>
              </ul>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </header>
  );
}
