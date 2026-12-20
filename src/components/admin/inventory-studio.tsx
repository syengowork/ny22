"use client";

import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Boxes,
  Check,
  Edit3,
  ExternalLink,
  ImagePlus,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { formatKesCents } from "@/lib/shipping";
import {
  adjustVariantStockAction,
  uploadProductMediaAction,
  upsertProductAction,
  type UpsertProductInput,
} from "@/app/admin/actions";
import type { AdminRole } from "@/lib/admin/auth";
import type { AdminProductItem, AdminVariantItem } from "@/lib/admin/queries";

const CATEGORY_MAP: Record<AdminProductItem["category"], string> = {
  tees: "Graphic Tees",
  jerseys: "047 Jerseys",
  headwear: "Headwear",
  bags: "Tote Bags",
};

const COLLECTION_MAP: Record<AdminProductItem["collection"], string> = {
  "nairobi-edition": "Nairobi Edition",
  "047-kits": "047 Kits",
  "047-essentials": "047 Essentials",
};

const COLOR_FAMILIES: AdminProductItem["colorFamily"][] = [
  "Black",
  "White",
  "Red",
  "Blue",
  "Gold",
  "Pink",
  "Cream",
];

type StockFilter = "all" | "low" | "sale" | "inactive";

interface ProductFormState {
  isNewProduct: boolean;
  id: string;
  sku: string;
  slug: string;
  name: string;
  subtitle: string;
  category: AdminProductItem["category"];
  collection: AdminProductItem["collection"];
  colorway: string;
  colorFamily: AdminProductItem["colorFamily"];
  swatchPrimary: string;
  swatchSecondary: string;
  costPriceKes: string;
  basePriceKes: string;
  salePriceKes: string;
  weightGrams: string;
  fabricSpec: string;
  gsm: string;
  fit: string;
  badge: string;
  isNew: boolean;
  isBestseller: boolean;
  isActive: boolean;
  imageSrc: string;
  hoverImageSrc: string;
  imageAlt: string;
  objectPosition: string;
  hoverObjectPos: string;
  gallery: { src: string; alt: string; position?: string }[];
  description: string;
  detailsText: string;
  tagsText: string;
  sizePreset: "apparel" | "onesize";
  openingStock: string;
}

function createEmptyProductForm(): ProductFormState {
  return {
    isNewProduct: true,
    id: "",
    sku: "NY-047-NEW-001",
    slug: "",
    name: "",
    subtitle: "Drop 01 · Heavyweight Cut",
    category: "tees",
    collection: "nairobi-edition",
    colorway: "Obsidian Black",
    colorFamily: "Black",
    swatchPrimary: "#141417",
    swatchSecondary: "",
    costPriceKes: "1900",
    basePriceKes: "4500",
    salePriceKes: "",
    weightGrams: "360",
    fabricSpec: "300 GSM Heavy Boxy Cotton",
    gsm: "300",
    fit: "Boxy Oversized",
    badge: "New Drop",
    isNew: true,
    isBestseller: false,
    isActive: true,
    imageSrc: "",
    hoverImageSrc: "",
    imageAlt: "",
    objectPosition: "50% 50%",
    hoverObjectPos: "50% 50%",
    gallery: [],
    description: "",
    detailsText:
      "100% heavy combed cotton jersey (300 GSM)\nRelaxed boxy silhouette with drop shoulders",
    tagsText: "nairobi edition, tee, 300gsm, 047",
    sizePreset: "apparel",
    openingStock: "12",
  };
}

function productToForm(p: AdminProductItem): ProductFormState {
  return {
    isNewProduct: false,
    id: p.id,
    sku: p.sku,
    slug: p.slug,
    name: p.name,
    subtitle: p.subtitle,
    category: p.category,
    collection: p.collection,
    colorway: p.colorway,
    colorFamily: p.colorFamily,
    swatchPrimary: p.swatchPrimary,
    swatchSecondary: p.swatchSecondary ?? "",
    costPriceKes: String(Math.round(p.costPriceCents / 100)),
    basePriceKes: String(Math.round(p.basePriceCents / 100)),
    salePriceKes: p.salePriceCents ? String(Math.round(p.salePriceCents / 100)) : "",
    weightGrams: String(p.weightGrams),
    fabricSpec: p.fabricSpec,
    gsm: p.gsm ? String(p.gsm) : "",
    fit: p.fit,
    badge: p.badge ?? "",
    isNew: p.isNew,
    isBestseller: p.isBestseller,
    isActive: p.isActive,
    imageSrc: p.imageSrc,
    hoverImageSrc: p.hoverImageSrc ?? "",
    imageAlt: p.imageAlt,
    objectPosition: p.objectPosition,
    hoverObjectPos: p.hoverObjectPos ?? "50% 50%",
    gallery: p.gallery.length > 0 ? p.gallery : [{ src: p.imageSrc, alt: p.imageAlt, position: p.objectPosition }],
    description: p.description,
    detailsText: p.details.join("\n"),
    tagsText: p.tags.join(", "),
    sizePreset: p.category === "headwear" || p.category === "bags" ? "onesize" : "apparel",
    openingStock: "10",
  };
}

export function InventoryStudio({
  products,
  role,
}: {
  products: AdminProductItem[];
  role: AdminRole;
}) {
  const router = useRouter();
  const canEditCatalog = role === "owner" || role === "manager";

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<string>("all");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");

  // Stock Adjustment Modal State
  const [adjustTarget, setAdjustTarget] = useState<{
    product: AdminProductItem;
    variant: AdminVariantItem;
  } | null>(null);
  const [adjDelta, setAdjDelta] = useState("10");
  const [adjReason, setAdjReason] = useState<
    "restock" | "return_restock" | "damage" | "shrinkage" | "audit_adjustment"
  >("restock");
  const [adjNote, setAdjNote] = useState("");
  const [adjSaving, setAdjSaving] = useState(false);
  const [adjError, setAdjError] = useState<string | null>(null);

  // Product & Media Editor Drawer State
  const [editor, setEditor] = useState<ProductFormState | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const flashToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3200);
  };

  // Portfolio Summary Metrics
  const kpis = useMemo(() => {
    let totalUnits = 0;
    let totalCostCents = 0;
    let totalRetailCents = 0;
    let lowOrOutVariants = 0;

    for (const p of products) {
      const effectiveCents = p.salePriceCents ?? p.basePriceCents;
      for (const v of p.variants) {
        totalUnits += v.stockQuantity;
        totalCostCents += v.stockQuantity * p.costPriceCents;
        totalRetailCents += v.stockQuantity * (effectiveCents + v.priceAdjustmentCents);
        if (v.stockQuantity <= 3) lowOrOutVariants++;
      }
    }

    return {
      productCount: products.length,
      totalUnits,
      totalCostCents,
      totalRetailCents,
      potentialGrossProfitCents: totalRetailCents - totalCostCents,
      lowOrOutVariants,
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== "all" && p.category !== catFilter) return false;
      if (stockFilter === "low" && !p.variants.some((v) => v.stockQuantity <= 3)) {
        return false;
      }
      if (stockFilter === "sale" && !p.salePriceCents) return false;
      if (stockFilter === "inactive" && p.isActive) return false;

      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.colorway.toLowerCase().includes(q) ||
        p.variants.some((v) => v.sku.toLowerCase().includes(q))
      );
    });
  }, [products, search, catFilter, stockFilter]);

  // Live Margin Simulator values inside Editor Drawer
  const marginSim = useMemo(() => {
    if (!editor) return null;
    const cost = Math.max(0, Number(editor.costPriceKes) || 0);
    const sell = Math.max(0, Number(editor.basePriceKes) || 0);
    const offer = Number(editor.salePriceKes) || 0;
    const hasOffer = offer > 0;
    const effective = hasOffer ? offer : sell;
    const discountPct =
      hasOffer && sell > 0 ? Math.round(((sell - offer) / sell) * 100) : 0;
    const grossProfit = effective - cost;
    const grossMarginPct =
      effective > 0 ? Math.round((grossProfit / effective) * 1000) / 10 : 0;
    const mpesaFee = Math.min(105, Math.round(effective * 0.0055));
    const paystackFee = Math.round(effective * 0.029);
    const includedVat = Math.round((effective * 16) / 116);

    return {
      cost,
      sell,
      offer,
      hasOffer,
      effective,
      discountPct,
      grossProfit,
      grossMarginPct,
      netAfterMpesa: grossProfit - mpesaFee,
      netAfterPaystack: grossProfit - paystackFee,
      includedVat,
      invalidOffer: hasOffer && offer >= sell,
      belowCost: effective > 0 && effective <= cost,
    };
  }, [editor]);

  const handleAdjustStockSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setAdjError(null);
    setAdjSaving(true);

    const parsed = Math.trunc(Number(adjDelta));
    const signedDelta =
      (adjReason === "damage" || adjReason === "shrinkage") && parsed > 0
        ? -parsed
        : parsed;

    const res = await adjustVariantStockAction({
      variantId: adjustTarget.variant.id,
      qtyDelta: signedDelta,
      reason: adjReason,
      note: adjNote,
    });

    setAdjSaving(false);
    if (!res.ok) {
      setAdjError(res.error || "Could not update stock.");
      return;
    }

    flashToast(
      `Updated ${adjustTarget.variant.sku}: ${res.data?.qtyBefore} → ${res.data?.qtyAfter} units`
    );
    setAdjustTarget(null);
    setAdjNote("");
    router.refresh();
  };

  const handleMediaFile = async (
    e: ChangeEvent<HTMLInputElement>,
    slot: "primary" | "hover" | "gallery"
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !editor) return;

    setEditorError(null);
    setUploadingSlot(slot);

    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", editor.category);

    const res = await uploadProductMediaAction(fd);
    setUploadingSlot(null);

    if (!res.ok || !res.data?.publicUrl) {
      setEditorError(res.error || "Media upload failed.");
      return;
    }

    const url = res.data.publicUrl;
    setEditor((prev) => {
      if (!prev) return prev;
      if (slot === "primary") {
        const nextGallery =
          prev.gallery.length > 0
            ? [{ src: url, alt: prev.imageAlt || prev.name, position: prev.objectPosition }, ...prev.gallery.slice(1)]
            : [{ src: url, alt: prev.imageAlt || prev.name, position: prev.objectPosition }];
        return { ...prev, imageSrc: url, gallery: nextGallery };
      }
      if (slot === "hover") {
        const hasSecond = prev.gallery.length >= 2;
        const nextGallery = hasSecond
          ? [prev.gallery[0], { src: url, alt: `${prev.name} alternate view`, position: prev.hoverObjectPos }, ...prev.gallery.slice(2)]
          : [...prev.gallery, { src: url, alt: `${prev.name} alternate view`, position: prev.hoverObjectPos }];
        return { ...prev, hoverImageSrc: url, gallery: nextGallery };
      }
      return {
        ...prev,
        gallery: [
          ...prev.gallery,
          { src: url, alt: `${prev.name} gallery view`, position: "50% 50%" },
        ],
      };
    });
    flashToast("Image uploaded to Supabase Storage.");
  };

  const handleProductSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editor) return;
    setEditorError(null);

    if (!editor.imageSrc.trim()) {
      setEditorError("Upload or paste a Primary Product Image before saving.");
      return;
    }

    setSavingProduct(true);

    const autoSlug =
      editor.slug.trim() ||
      `${editor.name}-${editor.colorFamily}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

    const openQty = Math.max(0, Math.trunc(Number(editor.openingStock) || 0));
    const initialSizes: UpsertProductInput["initialSizes"] = editor.isNewProduct
      ? editor.sizePreset === "onesize"
        ? [{ size: "OS", stock: openQty }]
        : (["S", "M", "L", "XL"] as const).map((sz) => ({ size: sz, stock: openQty }))
      : undefined;

    const finalGallery =
      editor.gallery.length > 0
        ? editor.gallery
        : [
            {
              src: editor.imageSrc.trim(),
              alt: editor.imageAlt.trim() || editor.name.trim(),
              position: editor.objectPosition.trim() || "50% 50%",
            },
          ];

    const payload: UpsertProductInput = {
      id: editor.id,
      sku: editor.sku,
      slug: autoSlug,
      name: editor.name,
      subtitle: editor.subtitle,
      category: editor.category,
      categoryLabel: CATEGORY_MAP[editor.category],
      collection: editor.collection,
      collectionLabel: COLLECTION_MAP[editor.collection],
      colorway: editor.colorway,
      colorFamily: editor.colorFamily,
      swatchPrimary: editor.swatchPrimary,
      swatchSecondary: editor.swatchSecondary || null,
      basePriceKes: Number(editor.basePriceKes),
      salePriceKes: editor.salePriceKes ? Number(editor.salePriceKes) : null,
      costPriceKes: Number(editor.costPriceKes),
      weightGrams: Number(editor.weightGrams) || 350,
      fabricSpec: editor.fabricSpec,
      gsm: editor.gsm ? Number(editor.gsm) : null,
      fit: editor.fit,
      badge: editor.badge || null,
      isNew: editor.isNew,
      isBestseller: editor.isBestseller,
      isActive: editor.isActive,
      imageSrc: editor.imageSrc,
      hoverImageSrc: editor.hoverImageSrc || null,
      gallery: finalGallery,
      imageAlt: editor.imageAlt || editor.name,
      objectPosition: editor.objectPosition || "50% 50%",
      hoverObjectPos: editor.hoverObjectPos || null,
      description: editor.description,
      details: editor.detailsText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean),
      tags: editor.tagsText
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
      initialSizes,
    };

    const res = await upsertProductAction(payload);
    setSavingProduct(false);

    if (!res.ok) {
      setEditorError(res.error || "Failed to save product.");
      return;
    }

    flashToast(
      editor.isNewProduct
        ? `Created "${editor.name}" and synced to live catalog.`
        : `Updated "${editor.name}" pricing & media.`
    );
    setEditor(null);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--ny-line)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[var(--fg-subtle)]">
            Live Catalog · Supabase Storage Media · Unit Margin Engine
          </p>
          <h1 className="ny-display mt-1.5 text-2xl font-medium uppercase tracking-[0.14em] text-[var(--fg-strong)] sm:text-3xl">
            Inventory &amp; Pricing Studio
          </h1>
        </div>

        {canEditCatalog && (
          <button
            type="button"
            onClick={() => {
              setEditorError(null);
              setEditor(createEmptyProductForm());
            }}
            className="ny-pill h-10 px-5"
          >
            <Plus className="h-4 w-4" />
            <span>New Piece</span>
          </button>
        )}
      </div>

      {toastMsg && (
        <div
          role="status"
          className="flex items-center justify-between border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-400"
        >
          <span className="flex items-center gap-2">
            <Check className="h-4 w-4" />
            <span>{toastMsg}</span>
          </span>
          <button type="button" onClick={() => setToastMsg(null)} aria-label="Dismiss notice">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Portfolio Valuation KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="ny-doc-card p-4">
          <p className="text-[9px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
            Catalog &amp; Units
          </p>
          <p className="ny-display ny-tnum mt-2 text-xl font-semibold text-[var(--fg-strong)]">
            {kpis.totalUnits.toLocaleString()} units
          </p>
          <p className="mt-1 text-[11px] text-[var(--fg-soft)]">
            Across {kpis.productCount} pieces
          </p>
        </div>

        <div className="ny-doc-card p-4">
          <p className="text-[9px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
            Inventory Cost Capital
          </p>
          <p className="ny-display ny-tnum mt-2 text-xl font-semibold text-[var(--fg-strong)]">
            {formatKesCents(kpis.totalCostCents)}
          </p>
          <p className="mt-1 text-[11px] text-[var(--fg-soft)]">
            Cash currently held in stock
          </p>
        </div>

        <div className="ny-doc-card p-4">
          <p className="text-[9px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
            Retail Sell-Through Value
          </p>
          <p className="ny-display ny-tnum mt-2 text-xl font-semibold text-emerald-500">
            {formatKesCents(kpis.totalRetailCents)}
          </p>
          <p className="ny-tnum mt-1 text-[11px] text-[var(--fg-soft)]">
            Est. GP {formatKesCents(kpis.potentialGrossProfitCents)}
          </p>
        </div>

        <div className="ny-doc-card p-4">
          <p className="text-[9px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
            Low / Out Variants (≤3)
          </p>
          <p
            className={`ny-display ny-tnum mt-2 text-xl font-semibold ${
              kpis.lowOrOutVariants > 0 ? "text-amber-400" : "text-emerald-500"
            }`}
          >
            {kpis.lowOrOutVariants} SKUs
          </p>
          <p className="mt-1 text-[11px] text-[var(--fg-soft)]">
            Tap any size pill to restock
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-subtle)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search SKU, piece name, colorway..."
            className="h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 pl-9 pr-3 text-xs text-[var(--fg-strong)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg-strong)] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by category"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="h-10 border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-[11px] uppercase tracking-[0.14em] text-[var(--fg-strong)]"
          >
            <option value="all">All Categories</option>
            <option value="tees">Graphic Tees</option>
            <option value="jerseys">047 Jerseys</option>
            <option value="headwear">Headwear</option>
            <option value="bags">Tote Bags</option>
          </select>

          <select
            aria-label="Filter by stock state"
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value as StockFilter)}
            className="h-10 border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-[11px] uppercase tracking-[0.14em] text-[var(--fg-strong)]"
          >
            <option value="all">All Stock States</option>
            <option value="low">Low / Out of Stock (≤3)</option>
            <option value="sale">Active Offer / Sale</option>
            <option value="inactive">Hidden / Inactive</option>
          </select>
        </div>
      </div>

      {/* Catalog & Atomic Variant Stock Table */}
      <div className="overflow-x-auto border border-[var(--ny-line)]">
        <table className="ny-doc-table">
          <thead>
            <tr>
              <th>Piece &amp; SKU</th>
              <th>Pricing (Cost / Sell / Offer)</th>
              <th>Unit Margin</th>
              <th>Variant Stock Matrix (Click to Adjust)</th>
              <th>30D Sold</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody className="ny-tnum">
            {filteredProducts.map((p) => {
              const effectiveCents = p.salePriceCents ?? p.basePriceCents;
              const unitProfitCents = effectiveCents - p.costPriceCents;
              const marginPct =
                effectiveCents > 0
                  ? Math.round((unitProfitCents / effectiveCents) * 1000) / 10
                  : 0;

              return (
                <tr key={p.id} className={!p.isActive ? "opacity-55" : ""}>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="relative h-14 w-11 shrink-0 overflow-hidden bg-[var(--ny-surface)]">
                        <Image
                          src={p.imageSrc}
                          alt={p.name}
                          fill
                          sizes="44px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-medium text-[var(--fg-strong)]">
                            {p.name}
                          </p>
                          {!p.isActive && (
                            <span className="border border-[var(--ny-line-strong)] px-1.5 py-0.5 text-[8px] uppercase">
                              Hidden
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[10px] uppercase tracking-[0.14em] text-[var(--fg-subtle)]">
                          {p.sku} · {p.colorway} · {p.weightGrams}g
                        </p>
                      </div>
                    </div>
                  </td>

                  <td>
                    <div className="space-y-0.5 text-[11px]">
                      <p className="text-[var(--fg-subtle)]">
                        Cost: {formatKesCents(p.costPriceCents)}
                      </p>
                      <p className="font-semibold text-[var(--fg-strong)]">
                        Sell: {formatKesCents(p.basePriceCents)}
                      </p>
                      {p.salePriceCents && (
                        <p className="font-semibold text-amber-400">
                          Offer: {formatKesCents(p.salePriceCents)}
                        </p>
                      )}
                    </div>
                  </td>

                  <td>
                    <p
                      className={`font-semibold ${
                        marginPct < 25 ? "text-[#e55c54]" : "text-emerald-500"
                      }`}
                    >
                      {marginPct}%
                    </p>
                    <p className="text-[10px] text-[var(--fg-subtle)]">
                      +{formatKesCents(unitProfitCents)}/u
                    </p>
                  </td>

                  <td>
                    <div className="flex flex-wrap gap-1.5">
                      {p.variants.map((v) => {
                        const isOut = v.stockQuantity === 0;
                        const isLow = v.stockQuantity > 0 && v.stockQuantity <= 3;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => {
                              setAdjError(null);
                              setAdjReason("restock");
                              setAdjDelta("10");
                              setAdjNote("");
                              setAdjustTarget({ product: p, variant: v });
                            }}
                            title={`Adjust stock for ${v.sku}`}
                            className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.1em] transition-colors hover:border-[var(--fg-strong)] ${
                              isOut
                                ? "border-[#c93b32]/60 bg-[#c93b32]/15 text-[#e55c54]"
                                : isLow
                                  ? "border-amber-500/50 bg-amber-500/15 text-amber-400"
                                  : "border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 text-[var(--fg-strong)]"
                            }`}
                          >
                            <span>{v.size}</span>
                            <span className="opacity-50">:</span>
                            <span className="font-bold">{v.stockQuantity}</span>
                          </button>
                        );
                      })}
                    </div>
                  </td>

                  <td className="font-medium text-[var(--fg-strong)]">{p.sold30d}u</td>

                  <td>
                    <div className="flex items-center gap-2">
                      {canEditCatalog && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditorError(null);
                            setEditor(productToForm(p));
                          }}
                          className="inline-flex h-8 items-center gap-1.5 border border-[var(--ny-line-strong)] px-2.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--fg-strong)] hover:border-[var(--fg-strong)]"
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                      )}
                      <Link
                        href={`/shop/${p.slug}`}
                        target="_blank"
                        aria-label={`View ${p.name} on storefront`}
                        className="inline-flex h-8 w-8 items-center justify-center border border-[var(--ny-line)] text-[var(--fg-soft)] hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ====================================================================
          ATOMIC STOCK ADJUSTMENT MODAL (WRITES DIRECTLY TO `inventory_ledger`)
         ==================================================================== */}
      {adjustTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Adjust Variant Stock"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleAdjustStockSubmit}
            className="ny-popover w-full max-w-[440px] space-y-4 p-6"
          >
            <div className="flex items-start justify-between border-b border-[var(--ny-line)] pb-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
                  Atomic Inventory Ledger Adjustment
                </p>
                <h2 className="ny-display mt-1 text-base font-medium uppercase tracking-[0.1em] text-[var(--fg-strong)]">
                  {adjustTarget.product.name} · Size {adjustTarget.variant.size}
                </h2>
                <p className="ny-tnum mt-0.5 text-[11px] text-[var(--fg-soft)]">
                  {adjustTarget.variant.sku} · Current On Hand:{" "}
                  <strong className="text-[var(--fg-strong)]">
                    {adjustTarget.variant.stockQuantity}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                aria-label="Close stock modal"
                className="ny-icon-btn h-8 w-8"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label
                htmlFor="adj-reason"
                className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]"
              >
                Ledger Reason
              </label>
              <select
                id="adj-reason"
                value={adjReason}
                onChange={(e) =>
                  setAdjReason(e.target.value as typeof adjReason)
                }
                className="h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
              >
                <option value="restock">Restock / New Batch Received (+)</option>
                <option value="return_restock">Customer Return Restock (+)</option>
                <option value="audit_adjustment">Cycle Count Audit (+/-)</option>
                <option value="damage">Damaged / Defective Write-Off (-)</option>
                <option value="shrinkage">Shrinkage / Loss (-)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="adj-delta"
                className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]"
              >
                Quantity Delta{" "}
                {adjReason === "damage" || adjReason === "shrinkage"
                  ? "(Deducted automatically)"
                  : "(Use negative for deductions)"}
              </label>
              <input
                id="adj-delta"
                type="number"
                required
                value={adjDelta}
                onChange={(e) => setAdjDelta(e.target.value)}
                className="ny-tnum h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
              />
            </div>

            <div>
              <label
                htmlFor="adj-note"
                className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]"
              >
                Audit Note (Batch / Supplier / Reason)
              </label>
              <input
                id="adj-note"
                type="text"
                value={adjNote}
                onChange={(e) => setAdjNote(e.target.value)}
                placeholder="e.g. Batch #04 from Industrial Area printer"
                className="h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
              />
            </div>

            {adjError && (
              <p className="border border-[#c93b32]/40 bg-[#c93b32]/10 p-2.5 text-xs text-[#e55c54]">
                {adjError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="h-10 border border-[var(--ny-line-strong)] px-4 text-[10px] uppercase tracking-[0.18em] text-[var(--fg-soft)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={adjSaving}
                className="ny-pill h-10 px-5 disabled:opacity-50"
              >
                {adjSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Boxes className="h-3.5 w-3.5" />
                )}
                <span>Commit to Ledger</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ====================================================================
          SLIDE-OVER PRODUCT, MEDIA UPLOADER & MARGIN PRICING STUDIO DRAWER
         ==================================================================== */}
      {editor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Product & Pricing Studio"
          className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
        >
          <form
            onSubmit={handleProductSave}
            data-lenis-prevent
            className="ny-drawer ny-drawer--right flex h-full w-[min(96vw,700px)] flex-col overflow-hidden"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-[var(--ny-line)] px-6 py-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--fg-subtle)]">
                  {editor.isNewProduct ? "Create Catalog Piece" : `Editing · ${editor.sku}`}
                </p>
                <h2 className="ny-display mt-0.5 text-base font-medium uppercase tracking-[0.12em] text-[var(--fg-strong)]">
                  {editor.name || "Untitled Piece"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditor(null)}
                aria-label="Close product studio"
                className="ny-icon-btn h-8 w-8"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {/* 1. PRICING & LIVE MARGIN SIMULATOR */}
              <div className="border border-[var(--ny-line-strong)] bg-[var(--bg)]/70 p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--fg-strong)]">
                  01 · Cost, Selling &amp; Offer Pricing Simulator (KES)
                </p>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                      Unit Cost (COGS) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={editor.costPriceKes}
                      onChange={(e) =>
                        setEditor({ ...editor, costPriceKes: e.target.value })
                      }
                      className="ny-tnum h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 px-3 text-xs text-[var(--fg-strong)]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                      Selling Price *
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={editor.basePriceKes}
                      onChange={(e) =>
                        setEditor({ ...editor, basePriceKes: e.target.value })
                      }
                      className="ny-tnum h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 px-3 text-xs text-[var(--fg-strong)]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-amber-400">
                      Offer / Sale Price
                    </label>
                    <input
                      type="number"
                      min="0"
                      placeholder="Optional promo"
                      value={editor.salePriceKes}
                      onChange={(e) =>
                        setEditor({ ...editor, salePriceKes: e.target.value })
                      }
                      className="ny-tnum h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 px-3 text-xs text-[var(--fg-strong)]"
                    />
                  </div>
                </div>

                {marginSim && (
                  <div className="ny-tnum mt-3 grid grid-cols-2 gap-2 border-t border-[var(--ny-line)] pt-3 text-[11px] sm:grid-cols-4">
                    <div>
                      <span className="block text-[9px] uppercase text-[var(--fg-subtle)]">
                        Gross Profit
                      </span>
                      <strong
                        className={
                          marginSim.grossProfit > 0
                            ? "text-emerald-500"
                            : "text-[#e55c54]"
                        }
                      >
                        KES {marginSim.grossProfit.toLocaleString()} ({marginSim.grossMarginPct}%)
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase text-[var(--fg-subtle)]">
                        Net After M-Pesa
                      </span>
                      <strong className="text-[var(--fg-strong)]">
                        KES {marginSim.netAfterMpesa.toLocaleString()}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase text-[var(--fg-subtle)]">
                        Net After Paystack
                      </span>
                      <strong className="text-[var(--fg-strong)]">
                        KES {marginSim.netAfterPaystack.toLocaleString()}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase text-[var(--fg-subtle)]">
                        Incl. 16% KE VAT
                      </span>
                      <strong className="text-[var(--fg-soft)]">
                        KES {marginSim.includedVat.toLocaleString()}
                      </strong>
                    </div>
                  </div>
                )}

                {marginSim?.invalidOffer && (
                  <p className="mt-2 flex items-center gap-1.5 text-[11px] text-[#e55c54]">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Offer price must be lower than the regular selling price.
                  </p>
                )}
                {marginSim?.belowCost && (
                  <p className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-400">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Warning: Effective selling price is at or below unit cost (negative margin).
                  </p>
                )}
              </div>

              {/* 2. SUPABASE STORAGE MEDIA UPLOADER */}
              <div className="space-y-3 border border-[var(--ny-line)] p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--fg-strong)]">
                  02 · Media Studio (Upload to Supabase Storage)
                </p>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Primary Image */}
                  <div className="space-y-2">
                    <span className="block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                      Primary Image *
                    </span>
                    <div className="relative aspect-[3/4] w-full overflow-hidden border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]">
                      {editor.imageSrc ? (
                        <Image
                          src={editor.imageSrc}
                          alt="Primary preview"
                          fill
                          sizes="280px"
                          style={{ objectPosition: editor.objectPosition }}
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-[10px] uppercase tracking-[0.2em] text-[var(--fg-subtle)]">
                          No Image
                        </div>
                      )}
                    </div>
                    <label className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-2 border border-[var(--ny-line-strong)] text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--fg-strong)] hover:border-[var(--fg-strong)]">
                      {uploadingSlot === "primary" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ImagePlus className="h-3.5 w-3.5" />
                      )}
                      <span>Upload Primary (WebP/JPG/PNG)</span>
                      <input
                        type="file"
                        accept="image/webp,image/jpeg,image/png,image/avif"
                        className="sr-only"
                        onChange={(e) => void handleMediaFile(e, "primary")}
                      />
                    </label>
                    <input
                      type="text"
                      value={editor.imageSrc}
                      onChange={(e) =>
                        setEditor({ ...editor, imageSrc: e.target.value })
                      }
                      placeholder="/media/... or https://..."
                      className="h-9 w-full border border-[var(--ny-line)] bg-[var(--bg)] px-2.5 text-[11px] text-[var(--fg-soft)]"
                    />
                  </div>

                  {/* Hover / Styled Image */}
                  <div className="space-y-2">
                    <span className="block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                      Hover / On-Model Image
                    </span>
                    <div className="relative aspect-[3/4] w-full overflow-hidden border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]">
                      {editor.hoverImageSrc ? (
                        <Image
                          src={editor.hoverImageSrc}
                          alt="Hover preview"
                          fill
                          sizes="280px"
                          style={{ objectPosition: editor.hoverObjectPos || "50% 50%" }}
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-[10px] uppercase tracking-[0.2em] text-[var(--fg-subtle)]">
                          Optional Hover Shot
                        </div>
                      )}
                    </div>
                    <label className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-2 border border-[var(--ny-line-strong)] text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--fg-strong)] hover:border-[var(--fg-strong)]">
                      {uploadingSlot === "hover" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ImagePlus className="h-3.5 w-3.5" />
                      )}
                      <span>Upload Hover Shot</span>
                      <input
                        type="file"
                        accept="image/webp,image/jpeg,image/png,image/avif"
                        className="sr-only"
                        onChange={(e) => void handleMediaFile(e, "hover")}
                      />
                    </label>
                    <input
                      type="text"
                      value={editor.hoverImageSrc}
                      onChange={(e) =>
                        setEditor({ ...editor, hoverImageSrc: e.target.value })
                      }
                      placeholder="Optional alternate URL"
                      className="h-9 w-full border border-[var(--ny-line)] bg-[var(--bg)] px-2.5 text-[11px] text-[var(--fg-soft)]"
                    />
                  </div>
                </div>

                {/* Extra Gallery Strip */}
                <div className="border-t border-[var(--ny-line)] pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-[0.18em] text-[var(--fg-subtle)]">
                      Gallery Angles ({editor.gallery.length})
                    </span>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--fg-strong)] hover:underline">
                      {uploadingSlot === "gallery" ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Plus className="h-3 w-3" />
                      )}
                      <span>Add Angle</span>
                      <input
                        type="file"
                        accept="image/webp,image/jpeg,image/png,image/avif"
                        className="sr-only"
                        onChange={(e) => void handleMediaFile(e, "gallery")}
                      />
                    </label>
                  </div>
                  {editor.gallery.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {editor.gallery.map((g, idx) => (
                        <div
                          key={`${g.src}-${idx}`}
                          className="group relative h-16 w-14 overflow-hidden border border-[var(--ny-line-strong)]"
                        >
                          <Image src={g.src} alt={g.alt} fill sizes="56px" className="object-cover" />
                          <button
                            type="button"
                            onClick={() =>
                              setEditor({
                                ...editor,
                                gallery: editor.gallery.filter((_, i) => i !== idx),
                              })
                            }
                            aria-label="Remove gallery photo"
                            className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-white opacity-0 transition group-hover:opacity-100"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* 3. CORE IDENTITY, SPECS & SHIPPING WEIGHT */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                    Product Name *
                  </label>
                  <input
                    required
                    value={editor.name}
                    onChange={(e) => setEditor({ ...editor, name: e.target.value })}
                    className="h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                    SKU *
                  </label>
                  <input
                    required
                    value={editor.sku}
                    onChange={(e) => setEditor({ ...editor, sku: e.target.value })}
                    className="ny-tnum h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs uppercase text-[var(--fg-strong)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                    URL Slug
                  </label>
                  <input
                    value={editor.slug}
                    onChange={(e) => setEditor({ ...editor, slug: e.target.value })}
                    placeholder="auto-generated-from-name"
                    className="h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                    Subtitle / Drop Tag
                  </label>
                  <input
                    value={editor.subtitle}
                    onChange={(e) => setEditor({ ...editor, subtitle: e.target.value })}
                    className="h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                    Category
                  </label>
                  <select
                    value={editor.category}
                    onChange={(e) =>
                      setEditor({
                        ...editor,
                        category: e.target.value as AdminProductItem["category"],
                      })
                    }
                    className="h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
                  >
                    <option value="tees">Graphic Tees</option>
                    <option value="jerseys">047 Jerseys</option>
                    <option value="headwear">Headwear</option>
                    <option value="bags">Tote Bags</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                    Collection
                  </label>
                  <select
                    value={editor.collection}
                    onChange={(e) =>
                      setEditor({
                        ...editor,
                        collection: e.target.value as AdminProductItem["collection"],
                      })
                    }
                    className="h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
                  >
                    <option value="nairobi-edition">Nairobi Edition</option>
                    <option value="047-kits">047 Kits</option>
                    <option value="047-essentials">047 Essentials</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                    Colorway Label *
                  </label>
                  <input
                    required
                    value={editor.colorway}
                    onChange={(e) => setEditor({ ...editor, colorway: e.target.value })}
                    className="h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                    Color Family &amp; Swatch
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={editor.colorFamily}
                      onChange={(e) =>
                        setEditor({
                          ...editor,
                          colorFamily: e.target.value as AdminProductItem["colorFamily"],
                        })
                      }
                      className="h-10 flex-1 border border-[var(--ny-line-strong)] bg-[var(--bg)] px-2.5 text-xs text-[var(--fg-strong)]"
                    >
                      {COLOR_FAMILIES.map((cf) => (
                        <option key={cf} value={cf}>
                          {cf}
                        </option>
                      ))}
                    </select>
                    <input
                      type="color"
                      aria-label="Primary swatch color"
                      value={editor.swatchPrimary}
                      onChange={(e) =>
                        setEditor({ ...editor, swatchPrimary: e.target.value })
                      }
                      className="h-10 w-10 cursor-pointer border border-[var(--ny-line-strong)] bg-transparent p-1"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                    Parcel Weight (Grams) *
                  </label>
                  <input
                    type="number"
                    required
                    min="50"
                    max="10000"
                    value={editor.weightGrams}
                    onChange={(e) =>
                      setEditor({ ...editor, weightGrams: e.target.value })
                    }
                    className="ny-tnum h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                    Fabric Spec &amp; Fit
                  </label>
                  <input
                    required
                    value={editor.fabricSpec}
                    onChange={(e) =>
                      setEditor({ ...editor, fabricSpec: e.target.value })
                    }
                    className="h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
                  />
                </div>
              </div>

              {editor.isNewProduct && (
                <div className="grid grid-cols-2 gap-4 border border-[var(--ny-line)] bg-[var(--bg)]/50 p-4">
                  <div>
                    <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                      Size Matrix
                    </label>
                    <select
                      value={editor.sizePreset}
                      onChange={(e) =>
                        setEditor({
                          ...editor,
                          sizePreset: e.target.value as "apparel" | "onesize",
                        })
                      }
                      className="h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
                    >
                      <option value="apparel">Apparel (S / M / L / XL)</option>
                      <option value="onesize">One Size (OS)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                      Opening Stock / Size
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={editor.openingStock}
                      onChange={(e) =>
                        setEditor({ ...editor, openingStock: e.target.value })
                      }
                      className="ny-tnum h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                  Editorial Description *
                </label>
                <textarea
                  required
                  rows={3}
                  value={editor.description}
                  onChange={(e) =>
                    setEditor({ ...editor, description: e.target.value })
                  }
                  className="w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] p-3 text-xs leading-relaxed text-[var(--fg-strong)]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                    Construction Details (1 per line)
                  </label>
                  <textarea
                    rows={3}
                    value={editor.detailsText}
                    onChange={(e) =>
                      setEditor({ ...editor, detailsText: e.target.value })
                    }
                    className="w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] p-3 text-xs text-[var(--fg-strong)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                    Search Tags (comma separated)
                  </label>
                  <textarea
                    rows={3}
                    value={editor.tagsText}
                    onChange={(e) =>
                      setEditor({ ...editor, tagsText: e.target.value })
                    }
                    className="w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] p-3 text-xs text-[var(--fg-strong)]"
                  />
                </div>
              </div>

              {/* Merchandising Flags */}
              <div className="flex flex-wrap gap-5 border-t border-[var(--ny-line)] pt-4 text-xs text-[var(--fg)]">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editor.isActive}
                    onChange={(e) =>
                      setEditor({ ...editor, isActive: e.target.checked })
                    }
                    className="ny-checkbox"
                  />
                  <span>Active on Storefront</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editor.isNew}
                    onChange={(e) =>
                      setEditor({ ...editor, isNew: e.target.checked })
                    }
                    className="ny-checkbox"
                  />
                  <span>New Drop</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editor.isBestseller}
                    onChange={(e) =>
                      setEditor({ ...editor, isBestseller: e.target.checked })
                    }
                    className="ny-checkbox"
                  />
                  <span>Bestseller</span>
                </label>
              </div>

              {editorError && (
                <p className="border border-[#c93b32]/40 bg-[#c93b32]/10 p-3 text-xs text-[#e55c54]">
                  {editorError}
                </p>
              )}
            </div>

            {/* Sticky Drawer Footer */}
            <div className="flex items-center justify-end gap-2.5 border-t border-[var(--ny-line)] px-6 py-4">
              <button
                type="button"
                onClick={() => setEditor(null)}
                className="h-10 border border-[var(--ny-line-strong)] px-4 text-[10px] uppercase tracking-[0.18em] text-[var(--fg-soft)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProduct || Boolean(marginSim?.invalidOffer)}
                className="ny-pill h-10 px-6 disabled:opacity-45"
              >
                {savingProduct && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{editor.isNewProduct ? "Create Piece" : "Save Changes"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}