import Link from "next/link";
import type { ReactNode } from "react";
import { StreetArrowUpRightIcon } from "@/components/icons/street-icons";

export interface PolicySectionMeta {
  id: string;
  number: string;
  title: string;
}

interface PolicyLayoutProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  lastUpdated: string;
  currentPath: "/contact" | "/shipping" | "/returns" | "/privacy" | "/cookies" | "/terms";
  sections: PolicySectionMeta[];
  children: ReactNode;
}

const ALL_POLICY_LINKS = [
  { href: "/contact", label: "Contact Us" },
  { href: "/shipping", label: "Shipping" },
  { href: "/returns", label: "Returns" },
  { href: "/privacy", label: "Privacy" },
  { href: "/cookies", label: "Cookies" },
  { href: "/terms", label: "Terms" },
] as const;

export function PolicyLayout({
  eyebrow,
  title,
  subtitle,
  lastUpdated,
  currentPath,
  sections,
  children,
}: PolicyLayoutProps) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="ny-section min-h-screen w-full pb-28 pt-[calc(var(--ny-topbar-h)+var(--ny-safe-top)+28px)] lg:pb-24"
    >
      {/* Masthead */}
      <header className="border-b border-[var(--ny-line)] pb-8 sm:pb-12">
        <div className="ny-wrap">
          <div className="flex flex-wrap items-center justify-between gap-3 text-[10px] uppercase tracking-[0.24em] text-[var(--fg-subtle)]">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2">
              <Link
                href="/"
                className="ny-ulink transition-colors hover:text-[var(--fg-strong)]"
              >
                Home
              </Link>
              <span aria-hidden="true">/</span>
              <span className="text-[var(--fg-strong)]">{title}</span>
            </nav>

            <span className="ny-tnum">Updated {lastUpdated} · Nairobi, KE (047)</span>
          </div>

          <div className="mt-6 max-w-[780px] sm:mt-8">
            <p className="text-[10px] font-medium uppercase tracking-[0.3em] text-[var(--fg-subtle)]">
              {eyebrow}
            </p>
            <h1 className="ny-display mt-2 text-3xl font-medium uppercase leading-[0.95] tracking-[0.14em] text-[var(--fg-strong)] sm:text-5xl">
              {title}
            </h1>
            <p className="mt-4 max-w-[62ch] text-xs leading-relaxed text-[var(--fg-soft)] sm:text-sm">
              {subtitle}
            </p>
          </div>

          {/* Cross-Page Client Care & Legal Switcher */}
          <nav
            aria-label="Client care and legal pages"
            className="-mx-[var(--ny-gutter)] mt-7 flex items-center gap-2 overflow-x-auto px-[var(--ny-gutter)] pb-1 sm:mx-0 sm:px-0 sm:pb-0"
          >
            {ALL_POLICY_LINKS.map((item) => {
              const active = item.href === currentPath;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-[10px] font-medium uppercase tracking-[0.18em] transition-colors ${
                    active
                      ? "border-[var(--fg-strong)] bg-[var(--fg-strong)] text-[var(--bg)]"
                      : "border-[var(--ny-line-strong)] text-[var(--fg-soft)] hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Split Grid: Sticky Index Rail + Editorial Body */}
      <div className="ny-wrap pt-10 sm:pt-14">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Desktop Sticky Section Index */}
          <aside className="hidden lg:sticky lg:top-[calc(var(--ny-topbar-h)+32px)] lg:col-span-3 lg:block">
            <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[var(--fg-subtle)]">
              On This Page
            </p>
            <ol className="mt-4 space-y-1 border-l border-[var(--ny-line)]">
              {sections.map((sec) => (
                <li key={sec.id}>
                  <a href={`#${sec.id}`} className="ny-doc-toc-link">
                    <span className="ny-tnum text-[10px] opacity-50">{sec.number}</span>
                    <span>{sec.title}</span>
                  </a>
                </li>
              ))}
            </ol>

            <div className="mt-8 border border-[var(--ny-line)] bg-[var(--ny-surface)]/35 p-4 text-xs">
              <p className="ny-display text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--fg-strong)]">
                Need Direct Help?
              </p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--fg-soft)]">
                Speak with our Nairobi studio team on orders, sizing, or DHL customs.
              </p>
              <Link
                href="/contact"
                className="ny-ulink mt-3 inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-strong)]"
              >
                <span>Contact Studio</span>
                <StreetArrowUpRightIcon className="h-3 w-3" />
              </Link>
            </div>
          </aside>

          {/* Content Column */}
          <div className="space-y-12 lg:col-span-9">{children}</div>
        </div>
      </div>
    </main>
  );
}