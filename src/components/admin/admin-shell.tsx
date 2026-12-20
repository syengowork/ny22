"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BookOpen,
  Boxes,
  ExternalLink,
  LogOut,
  Menu,
  PackageCheck,
  X,
} from "lucide-react";
import { StreetThemeIcon } from "@/components/icons/street-icons";
import { adminSignOutAction } from "@/app/admin/actions";
import type { AdminSession } from "@/lib/admin/auth";

const NAV_ITEMS = [
  { href: "/admin", label: "Command & P&L", icon: Activity, exact: true },
  { href: "/admin/inventory", label: "Inventory & Pricing", icon: Boxes },
  { href: "/admin/orders", label: "Orders & Dispatch", icon: PackageCheck },
  { href: "/admin/ledger", label: "Ledgers & Expenses", icon: BookOpen },
];

export function AdminShell({
  session,
  children,
}: {
  session: AdminSession;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "/admin";
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const toggleTheme = () => {
    const root = document.documentElement;
    const next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
    root.setAttribute("data-theme", next);
    try {
      window.localStorage.setItem("ny-theme", next);
    } catch {
      // Ignore storage limits
    }
  };

  return (
    <div className="ny-section flex min-h-screen w-full">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden w-[252px] shrink-0 flex-col justify-between border-r border-[var(--ny-line)] bg-[var(--ny-surface)]/45 p-5 lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div>
          <div className="flex items-center justify-between border-b border-[var(--ny-line)] pb-5">
            <Link href="/admin" className="flex items-center gap-2.5">
              <Image
                src="/logo.svg"
                alt="Nairobi Yetu"
                width={88}
                height={34}
                unoptimized
                className="ny-brand-mark h-7 w-auto object-contain"
              />
              <span className="border border-[var(--ny-line-strong)] px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-[0.22em] text-[var(--fg-soft)]">
                OPS
              </span>
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark or light theme"
              className="ny-icon-btn h-8 w-8"
            >
              <StreetThemeIcon className="h-4 w-4" />
            </button>
          </div>

          <nav aria-label="Admin workspaces" className="mt-5 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 px-3.5 py-2.5 text-xs font-medium uppercase tracking-[0.14em] transition-colors ${
                    active
                      ? "bg-[var(--fg-strong)] text-[var(--bg)]"
                      : "text-[var(--fg-soft)] hover:bg-[var(--ny-surface)] hover:text-[var(--fg-strong)]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-[var(--ny-line)] pt-4">
          <div className="text-[11px]">
            <p className="truncate font-medium text-[var(--fg-strong)]">
              {session.fullName}
            </p>
            <p className="truncate text-[10px] uppercase tracking-[0.16em] text-[var(--fg-subtle)]">
              {session.role} · {session.email}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-[var(--fg-soft)] hover:text-[var(--fg-strong)]"
            >
              <span>Storefront</span>
              <ExternalLink className="h-3 w-3" />
            </Link>

            <form action={adminSignOutAction}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-[#e55c54] hover:underline"
              >
                <LogOut className="h-3 w-3" />
                <span>Sign Out</span>
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-[var(--ny-line)] bg-[var(--ny-glass)] px-4 backdrop-blur-lg lg:hidden">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open admin menu"
            className="ny-icon-btn h-9 w-9"
          >
            <Menu className="h-5 w-5" />
          </button>

          <span className="ny-display text-xs font-semibold uppercase tracking-[0.24em] text-[var(--fg-strong)]">
            047 OPS COMMAND
          </span>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="ny-icon-btn h-9 w-9"
          >
            <StreetThemeIcon className="h-4 w-4" />
          </button>
        </header>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="absolute inset-0 bg-black/65 backdrop-blur-sm"
              onClick={() => setMobileNavOpen(false)}
            />
            <div className="ny-drawer absolute inset-y-0 left-0 flex w-[270px] flex-col justify-between p-5">
              <div>
                <div className="flex items-center justify-between border-b border-[var(--ny-line)] pb-4">
                  <span className="ny-display text-xs font-semibold uppercase tracking-[0.24em] text-[var(--fg-strong)]">
                    NAIROBI YETU · OPS
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileNavOpen(false)}
                    aria-label="Close admin menu"
                    className="ny-icon-btn h-8 w-8"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <nav className="mt-4 space-y-1">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = item.exact
                      ? pathname === item.href
                      : pathname.startsWith(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileNavOpen(false)}
                        className={`flex items-center gap-3 px-3.5 py-2.5 text-xs font-medium uppercase tracking-[0.14em] ${
                          active
                            ? "bg-[var(--fg-strong)] text-[var(--bg)]"
                            : "text-[var(--fg-soft)]"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </nav>
              </div>

              <form action={adminSignOutAction} className="border-t border-[var(--ny-line)] pt-4">
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 border border-[var(--ny-line-strong)] py-2.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#e55c54]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </form>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}