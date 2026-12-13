import { Wordmark } from "@/components/brand";
import { FooterMark } from "@/components/footer-mark";
import { APP_URL } from "@/lib/site";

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
      { href: APP_URL, label: "Sign in" },
      { href: APP_URL, label: "Get started" },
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

export function SiteFooter() {
  return (
    <footer className="overflow-hidden border-t border-line pb-20 md:pb-0">
      <div className="bg-surface">
      <div className="wrap grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))]">
        <div className="max-w-[24rem]">
          <Wordmark />
          <p className="mt-4 text-[15px] text-ink-muted">
            Workflows across your apps, with AI to draft and a person to
            approve.
          </p>
        </div>
        {GROUPS.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            <h2 className="text-sm font-semibold">{group.title}</h2>
            <ul className="mt-3 space-y-2 text-[15px] text-ink-muted">
              {group.links.map((link) => (
                <li key={link.label}>
                  <a className="hover:text-ink" href={link.href}>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="wrap">
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line py-6 text-sm text-ink-faint">
          <p>© 2026 AgentOS</p>
          <p>Workflows that wait for your approval.</p>
        </div>
      </div>
      </div>
      <div aria-hidden="true" className="overflow-hidden border-t border-line">
        <FooterMark />
      </div>
    </footer>
  );
}
