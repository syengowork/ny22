import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLiveProductBySlug } from "@/lib/store-catalog";
import { ProductDetailView } from "@/components/shop/product-detail-view";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getLiveProductBySlug(slug);
  if (!product) {
    return { title: "Piece Not Found — NAIROBI YETU" };
  }

  return {
    title: `${product.name} (${product.colorway}) — NAIROBI YETU`,
    description: product.description,
    openGraph: {
      title: `${product.name} · ${product.colorway} — NAIROBI YETU`,
      description: `${product.fabricSpec} · KES ${product.priceKes.toLocaleString("en-KE")}`,
      images: [{ url: product.imageSrc, alt: product.imageAlt }],
    },
  };
}

async function ProductLoader({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await getLiveProductBySlug(slug);
  if (!product) notFound();
  return <ProductDetailView product={product} />;
}

export default function ProductPage(props: ProductPageProps) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="ny-section min-h-screen w-full pb-28 pt-[calc(var(--ny-topbar-h)+var(--ny-safe-top)+28px)]"
    >
      <Suspense
        fallback={
          <div className="ny-wrap py-20 text-center text-xs uppercase tracking-[0.24em] text-[var(--fg-subtle)]">
            Loading piece...
          </div>
        }
      >
        <ProductLoader {...props} />
      </Suspense>
    </main>
  );
}