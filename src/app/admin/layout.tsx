import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin Command Center — NAIROBI YETU",
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="ny-section flex min-h-screen items-center justify-center text-xs uppercase tracking-[0.26em] text-[var(--fg-subtle)]">
          Loading 047 Operations Command...
        </div>
      }
    >
      {children}
    </Suspense>
  );
}