"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Play, Share2 } from "lucide-react";
import { FadeIn } from "@/components/motion/fade-in";
import {
  StreetArrowUpRightIcon,
  StreetCloseIcon,
} from "@/components/icons/street-icons";
import {
  SOCIAL_MOTION_ITEMS,
  type SocialMotionItem,
  type SocialPlatform,
} from "@/data/explore";

const PLATFORM_TABS: { id: SocialPlatform; label: string }[] = [
  { id: "all", label: "All Motion" },
  { id: "instagram", label: "Instagram Reels" },
  { id: "tiktok", label: "TikTok" },
  { id: "youtube", label: "YouTube Shorts" },
];

const SOCIAL_CHANNELS = [
  {
    platform: "instagram" as const,
    name: "Instagram",
    handle: "@nairobiyetu_brand",
    href: "https://www.instagram.com/nairobiyetu_brand/",
  },
  {
    platform: "tiktok" as const,
    name: "TikTok",
    handle: "@nairobiyetu_brand",
    href: "https://www.tiktok.com/@nairobiyetu_brand",
  },
  {
    platform: "youtube" as const,
    name: "YouTube",
    handle: "@nairobiyetu_brand",
    href: "https://www.youtube.com/@nairobiyetu_brand",
  },
];

function buildEmbedUrl(item: SocialMotionItem): string | null {
  if (!item.embedId) return null;
  switch (item.platform) {
    case "instagram":
      return `https://www.instagram.com/reel/${item.embedId}/embed/captioned/`;
    case "tiktok":
      return `https://www.tiktok.com/embed/v2/${item.embedId}`;
    case "youtube":
      return `https://www.youtube-nocookie.com/embed/${item.embedId}?autoplay=1&rel=0&playsinline=1`;
    default:
      return null;
  }
}

export function SocialStage() {
  const prefersReduced = useReducedMotion();
  const [platform, setPlatform] = useState<SocialPlatform>("all");
  const [activeClip, setActiveClip] = useState<SocialMotionItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const visibleClips = useMemo(
    () =>
      platform === "all"
        ? SOCIAL_MOTION_ITEMS
        : SOCIAL_MOTION_ITEMS.filter((item) => item.platform === platform),
    [platform]
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  // Lock Lenis scroll & bind Escape while player modal is open
  useEffect(() => {
    if (!activeClip) return;
    window.dispatchEvent(new CustomEvent("ny:scroll-lock", { detail: true }));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveClip(null);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.dispatchEvent(new CustomEvent("ny:scroll-lock", { detail: false }));
    };
  }, [activeClip]);

  const handleShareClip = async (item: SocialMotionItem) => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: `NAIROBI YETU — ${item.title}`,
          text: item.caption,
          url: item.externalUrl,
        });
      } else {
        await navigator.clipboard.writeText(item.externalUrl);
      }
      setCopiedId(item.id);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // User dismissed share sheet
    }
  };

  return (
    <section
      id="social-stage"
      aria-labelledby="social-stage-heading"
      className="ny-section ny-cv-auto relative w-full border-t border-[var(--ny-line)] py-[var(--ny-section-y)]"
    >
      <div className="ny-wrap">
        {/* Section Header + Platform Filter */}
        <FadeIn
          as="header"
          y={16}
          amount={0.3}
          className="mb-10 flex flex-col justify-between gap-6 lg:mb-14 lg:flex-row lg:items-end"
        >
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.3em] text-[var(--fg-subtle)]">
              Live Social Feed · Reels · TikTok · Shorts
            </p>
            <h2
              id="social-stage-heading"
              className="ny-display mt-2 text-2xl font-medium uppercase tracking-[0.16em] text-[var(--fg-strong)] sm:text-3xl md:text-[34px]"
            >
              047 IN MOTION
            </h2>
          </div>

          <div
            role="group"
            aria-label="Filter social videos by platform"
            className="-mx-[var(--ny-gutter)] flex items-center gap-2 overflow-x-auto px-[var(--ny-gutter)] pb-1 lg:mx-0 lg:px-0 lg:pb-0"
          >
            {PLATFORM_TABS.map((tab) => {
              const active = platform === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPlatform(tab.id)}
                  aria-pressed={active}
                  className={`inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-[10px] font-medium uppercase tracking-[0.18em] transition-colors ${
                    active
                      ? "border-[var(--fg-strong)] bg-[var(--fg-strong)] text-[var(--bg)]"
                      : "border-[var(--ny-line-strong)] text-[var(--fg-soft)] hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </FadeIn>

        {/* 9:16 Vertical Motion Cards Grid */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {visibleClips.map((item, idx) => {
            const canPlayInline = Boolean(item.localVideoSrc || item.embedId);
            const isCopied = copiedId === item.id;

            return (
              <motion.article
                key={item.id}
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 20 }}
                whileInView={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{
                  duration: prefersReduced ? 0.2 : 0.6,
                  delay: prefersReduced ? 0 : (idx % 4) * 0.06,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="group flex flex-col"
              >
                {/* 9:16 Vertical Cover Facade (zero third-party JS until clicked) */}
                <div className="ny-runway-frame relative aspect-[9/14] w-full overflow-hidden bg-[var(--ny-surface)]">
                  <Image
                    src={item.posterSrc}
                    alt={item.title}
                    fill
                    sizes="(min-width: 1536px) 340px, (min-width: 1024px) 25vw, (min-width: 640px) 48vw, 100vw"
                    style={{ objectPosition: item.posterPosition }}
                    className="ny-runway-img object-cover"
                  />

                  {/* Crisp Top & Bottom Editorial Scrim */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/60 to-transparent"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/80 via-black/35 to-transparent"
                  />

                  {/* Top Platform Pill + Duration */}
                  <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.2em] text-white backdrop-blur-md">
                      <PlatformMark platform={item.platform} className="h-3 w-3" />
                      <span>{item.tag}</span>
                    </span>
                    <span className="ny-tnum rounded-full bg-black/60 px-2 py-0.5 text-[9px] font-medium tracking-[0.12em] text-white/90 backdrop-blur-md">
                      {item.duration}
                    </span>
                  </div>

                  {/* Center Play Action (Opens Lazy Player or Direct Social Link) */}
                  {canPlayInline ? (
                    <button
                      type="button"
                      onClick={() => setActiveClip(item)}
                      aria-label={`Play ${item.title}`}
                      className="absolute inset-0 z-10 flex cursor-pointer items-center justify-center"
                    >
                      <span className="flex h-14 w-14 items-center justify-center rounded-full border border-white/35 bg-black/55 text-white backdrop-blur-md transition-transform duration-300 group-hover:scale-110 group-hover:bg-white group-hover:text-black">
                        <Play className="ml-0.5 h-5 w-5 fill-current" />
                      </span>
                    </button>
                  ) : (
                    <a
                      href={item.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Watch ${item.title} on ${item.platform}`}
                      className="absolute inset-0 z-10 flex items-center justify-center"
                    >
                      <span className="flex h-14 w-14 items-center justify-center rounded-full border border-white/35 bg-black/55 text-white backdrop-blur-md transition-transform duration-300 group-hover:scale-110 group-hover:bg-white group-hover:text-black">
                        <Play className="ml-0.5 h-5 w-5 fill-current" />
                      </span>
                    </a>
                  )}

                  {/* Bottom Handle + Share / Open Utility Bar */}
                  <div className="absolute inset-x-3 bottom-3 z-20 flex items-end justify-between gap-2 text-white">
                    <div className="min-w-0">
                      <p className="text-[9px] uppercase tracking-[0.2em] text-white/70">
                        {item.handle}
                      </p>
                      <h3 className="ny-display mt-0.5 truncate text-xs font-medium tracking-[0.04em] sm:text-sm">
                        {item.title}
                      </h3>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleShareClip(item)}
                        aria-label={`Share ${item.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white backdrop-blur-md transition hover:bg-white hover:text-black"
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Share2 className="h-3.5 w-3.5" />
                        )}
                      </button>

                      <a
                        href={item.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${item.title} on ${item.platform}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white backdrop-blur-md transition hover:bg-white hover:text-black"
                      >
                        <StreetArrowUpRightIcon className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                </div>

                <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[var(--fg-soft)]">
                  {item.caption}
                </p>
              </motion.article>
            );
          })}
        </div>

        {/* Direct Official Social Channels Strip */}
        <div className="mt-12 grid grid-cols-1 gap-3 border-t border-[var(--ny-line)] pt-8 sm:grid-cols-3">
          {SOCIAL_CHANNELS.map((ch) => (
            <a
              key={ch.name}
              href={ch.href}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between border border-[var(--ny-line)] bg-[var(--ny-surface)]/45 px-5 py-4 transition-colors hover:border-[var(--fg-strong)]"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--ny-line-strong)] text-[var(--fg-strong)]">
                  <PlatformMark platform={ch.platform} className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--fg-subtle)]">
                    Follow on {ch.name}
                  </p>
                  <p className="ny-display mt-0.5 text-sm font-medium tracking-[0.04em] text-[var(--fg-strong)]">
                    {ch.handle}
                  </p>
                </div>
              </div>
              <StreetArrowUpRightIcon className="h-4 w-4 text-[var(--fg-soft)] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--fg-strong)]" />
            </a>
          ))}
        </div>
      </div>

      {/* ====================================================================
          LAZY-MOUNTED SOCIAL & CAMPAIGN VIDEO PLAYER MODAL
         ==================================================================== */}
      <AnimatePresence>
        {activeClip && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={activeClip.title}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.15 : 0.25 }}
            onClick={() => setActiveClip(null)}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 12 }}
              animate={prefersReduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              data-lenis-prevent
              className="ny-popover relative w-full max-w-[440px] overflow-hidden rounded-2xl"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-[var(--ny-line)] px-4 py-3">
                <div className="flex min-w-0 items-center gap-2">
                  <PlatformMark
                    platform={activeClip.platform}
                    className="h-4 w-4 shrink-0 text-[var(--fg-strong)]"
                  />
                  <p className="ny-display truncate text-xs font-medium uppercase tracking-[0.12em] text-[var(--fg-strong)]">
                    {activeClip.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveClip(null)}
                  aria-label="Close video player"
                  className="ny-icon-btn h-8 w-8"
                >
                  <StreetCloseIcon className="h-4 w-4" />
                </button>
              </div>

              {/* Player Surface: Native MP4 first, else lazy sandboxed platform iframe */}
              <div className="relative bg-black">
                {activeClip.localVideoSrc ? (
                  <video
                    src={activeClip.localVideoSrc}
                    poster={activeClip.posterSrc}
                    controls
                    autoPlay
                    loop
                    playsInline
                    className="max-h-[70svh] w-full object-contain"
                  />
                ) : (
                  (() => {
                    const embedSrc = buildEmbedUrl(activeClip);
                    return embedSrc ? (
                      <iframe
                        src={embedSrc}
                        title={activeClip.title}
                        loading="lazy"
                        allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                        allowFullScreen
                        referrerPolicy="strict-origin-when-cross-origin"
                        className="h-[68svh] w-full border-0"
                      />
                    ) : null;
                  })()
                )}
              </div>

              {/* Modal Action Footer */}
              <div className="flex items-center justify-between gap-3 border-t border-[var(--ny-line)] px-4 py-3">
                <button
                  type="button"
                  onClick={() => handleShareClip(activeClip)}
                  className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)] hover:text-[var(--fg-strong)]"
                >
                  {copiedId === activeClip.id ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Copied Link</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="h-3.5 w-3.5" />
                      <span>Share Clip</span>
                    </>
                  )}
                </button>

                <a
                  href={activeClip.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ny-pill min-h-[32px] px-3.5 text-[10px]"
                >
                  <span>Open Original</span>
                  <StreetArrowUpRightIcon className="h-3 w-3" />
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function PlatformMark({
  platform,
  className,
}: {
  platform: Exclude<SocialPlatform, "all">;
  className?: string;
}) {
  if (platform === "tiktok") {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48Z" />
      </svg>
    );
  }

  if (platform === "youtube") {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46A2.75 2.75 0 0 0 2.42 7.2 28.8 28.8 0 0 0 2 12a28.8 28.8 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 0 0 1.94-1.95A28.8 28.8 0 0 0 22 12a28.8 28.8 0 0 0-.42-4.81ZM10 15.2V8.8l5.4 3.2L10 15.2Z" />
      </svg>
    );
  }

  // Instagram Reels glyph
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="square"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="4.5" />
      <path d="M3.5 8.5h17" />
      <path d="m8.5 3.5 2.5 5M14.5 3.5l2.5 5" />
      <polygon points="10.2,11.6 15.2,14.5 10.2,17.4" fill="currentColor" stroke="none" />
    </svg>
  );
}