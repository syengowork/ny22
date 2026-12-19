import { Suspense } from "react";
import type { Metadata } from "next";
import { ShopExperience } from "@/components/shop/shop-experience";

export const metadata: Metadata = {
  title: "Shop — NAIROBI YETU | 047 Streetwear Archive",
  description:
    "Explore the complete Nairobi Yetu catalog. Filter, search, and shop 300 GSM Nairobi Edition tees, 047 jacquard jerseys, trucker caps, beanies, and canvas totes.",
};

function ShopFallback() {
  return (
    <div className="ny-section min-h-screen w-full pt-[calc(var(--ny-topbar-h)+var(--ny-safe-top)+44px)]">
      <div className="ny-wrap">
        <div className="h-10 w-64 animate-pulse bg-[var(--ny-surface)]" />
        <div className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="aspect-[3/4] w-full animate-pulse bg-[var(--ny-surface)]"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ShopPage() {
  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen w-full">
      <Suspense fallback={<ShopFallback />}>
        <ShopExperience />
      </Suspense>
    </main>
  );
}