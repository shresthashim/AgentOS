import { ArrowUp, ArrowUpRight, Mail } from "lucide-react";
import { Wordmark } from "@/components/brand";
import { FooterMark } from "@/components/footer-mark";
import { APP_URL, APPS, CONTACT_EMAIL } from "@/lib/site";

const GROUPS = [
  {
    title: "Product",
    links: [
      { href: "/#how", label: "How it works" },
      { href: "/#templates", label: "Templates" },
    ],
  },
  {
    title: "Use cases",
    links: [
      { href: "/#teams", label: "Sales" },
      { href: "/#teams", label: "Operations" },
      { href: "/#teams", label: "Support" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: APP_URL, label: "Sign in", external: true },
      { href: APP_URL, label: "Get started", external: true },
      { href: "/#faq", label: "FAQ" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms of service" },
    ],
  },
];

/**
 * Lit from its top edge like the rest of the page, fading into the floor the
 * 3D name stands on, so the page ends on one picture rather than two bands.
 */
export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden pb-20 md:pb-0">
      <div className="relative bg-[linear-gradient(to_bottom,var(--surface)_0%,var(--surface)_70%,var(--canvas)_100%)]">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,var(--line-strong)_18%,color-mix(in_srgb,var(--cobalt)_75%,transparent)_50%,var(--line-strong)_82%,transparent)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-0 h-64 w-[min(64rem,100%)] -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--cobalt)_16%,transparent),transparent)]"
        />

        <div className="wrap relative grid grid-cols-2 gap-x-8 gap-y-10 pb-12 pt-16 sm:grid-cols-4 sm:pt-20 lg:grid-cols-[minmax(0,1.5fr)_repeat(4,minmax(0,1fr))]">
          <div className="col-span-2 max-w-[24rem] sm:col-span-4 lg:col-span-1">
            <Wordmark />
            <p className="mt-4 text-[15px] text-ink-muted">
              Workflows across your apps, with AI to draft and a person to
              approve.
            </p>
            <ul aria-label="Works with" className="mt-6 flex flex-wrap gap-1.5">
              {APPS.map((app) => (
                <li
                  key={app.slug}
                  title={app.name}
                  className="flex size-8 items-center justify-center rounded-[0.6rem] border border-line bg-canvas shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/apps/${app.slug}.svg`} alt={app.name} width={16} height={16} className="size-4" />
                </li>
              ))}
            </ul>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="mt-6 inline-flex items-center gap-2 text-[15px] text-ink-muted transition-colors hover:text-ink"
            >
              <Mail size={16} aria-hidden="true" className="text-cobalt-ink" />
              {CONTACT_EMAIL}
            </a>
          </div>

          {GROUPS.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <h2 className="label-mono text-ink-faint">{group.title}</h2>
              <ul className="mt-4 space-y-2.5 text-[15px] text-ink-muted">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <a className="group inline-flex items-center gap-1 transition-colors hover:text-ink" href={link.href}>
                      {link.label}
                      {"external" in link ? (
                        <ArrowUpRight
                          size={14}
                          aria-hidden="true"
                          className="text-ink-faint transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-cobalt-ink"
                        />
                      ) : null}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="wrap relative">
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line py-6 text-sm text-ink-faint">
            <p className="flex flex-col gap-1 sm:flex-row sm:items-center">
              <span>© 2026 AgentOS</span>
              <span className="mx-2.5 hidden text-line-strong sm:inline" aria-hidden="true">·</span>
              <span>Workflows that wait for your approval.</span>
            </p>
            <a
              href="#top"
              className="group inline-flex h-9 items-center gap-2 rounded-full border border-line-strong px-3.5 font-medium text-ink-muted transition-colors hover:border-cobalt hover:text-ink"
            >
              Back to top
              <ArrowUp size={15} aria-hidden="true" className="transition-transform duration-200 group-hover:-translate-y-0.5" />
            </a>
          </div>
        </div>
      </div>
      <div aria-hidden="true" className="overflow-hidden">
        <FooterMark />
      </div>
    </footer>
  );
}
