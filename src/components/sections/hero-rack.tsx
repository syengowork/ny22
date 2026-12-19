"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { createRackScene } from "@/lib/gl/rack-scene";
import { mountSingleViewStage } from "@/lib/gl/stage";

export function HeroRack() {
  const prefersReduced = useReducedMotion();

  const sectionRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const watermarkRef = useRef<HTMLDivElement | null>(null);

  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loadPct, setLoadPct] = useState(0);
  const [hasScrolled, setHasScrolled] = useState(false);

  // Mount Three.js 3D Garment Rack as a pure tactile display showcase (zero hover/click re-renders)
  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    let cancelled = false;
    let destroyStage: (() => void) | null = null;

    mountSingleViewStage(container, (kit) =>
      createRackScene(kit, "tshirts", {
        onProgress: (f) => {
          if (!cancelled) setLoadPct(Math.round(f * 100));
        },
        onHoverChange: () => {},
        onSelectChange: () => {},
      })
    )
      .then(({ stage }) => {
        if (cancelled) {
          stage.destroy();
          return;
        }
        destroyStage = stage.destroy;
        setReady(true);
      })
      .catch((err) => {
        console.error("[HeroRack] WebGL initialization failed:", err);
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      destroyStage?.();
    };
  }, []);

  // Dismiss the scroll cue gracefully once the user begins scrolling
  useEffect(() => {
    const syncScroll = () => {
      const passed = window.scrollY > 48;
      setHasScrolled((prev) => (prev === passed ? prev : passed));
    };

    const rafId = window.requestAnimationFrame(syncScroll);
    window.addEventListener("scroll", syncScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", syncScroll);
    };
  }, []);

  // Subtle ambient wall-watermark parallax on fine pointers (self-sleeping RAF, 0% idle CPU)
  useEffect(() => {
    if (prefersReduced) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    const section = sectionRef.current;
    const mark = watermarkRef.current;
    if (!section || !mark) return;

    let curX = 0;
    let curY = 0;
    let targetX = 0;
    let targetY = 0;
    let rafId: number | null = null;

    const step = () => {
      curX += (targetX - curX) * 0.08;
      curY += (targetY - curY) * 0.08;

      mark.style.transform = `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, 0)`;

      if (Math.abs(targetX - curX) < 0.05 && Math.abs(targetY - curY) < 0.05) {
        curX = targetX;
        curY = targetY;
        mark.style.transform = `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, 0)`;
        rafId = null;
        return;
      }

      rafId = window.requestAnimationFrame(step);
    };

    const kick = () => {
      if (rafId === null) rafId = window.requestAnimationFrame(step);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const rect = section.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      targetX = -nx * 20;
      targetY = -ny * 10;
      kick();
    };

    const onPointerLeave = () => {
      targetX = 0;
      targetY = 0;
      kick();
    };

    section.addEventListener("pointermove", onPointerMove, { passive: true });
    section.addEventListener("pointerleave", onPointerLeave);

    return () => {
      section.removeEventListener("pointermove", onPointerMove);
      section.removeEventListener("pointerleave", onPointerLeave);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      mark.style.transform = "";
    };
  }, [prefersReduced]);

  const handleScrollDown = () => {
    window.dispatchEvent(new CustomEvent("ny:scroll-to", { detail: "#lookbook" }));
  };

  const showScrollCue = (ready || failed) && !hasScrolled;

  return (
    <section
      ref={sectionRef}
      id="showroom"
      aria-label="Nairobi Yetu 3D Garment Rack"
      className="ny-hero-stage relative w-full overflow-hidden border-b border-[var(--ny-line)] select-none"
    >
      {/* Dual-theme architectural studio cyclorama lighting */}
      <div
        aria-hidden="true"
        className="ny-hero-vignette pointer-events-none absolute inset-0"
      />

      {/* Subtle studio floor contact glow grounding the hanging rack */}
      <div
        aria-hidden="true"
        className="ny-hero-floor-glow pointer-events-none absolute inset-x-0 bottom-0 h-[36%]"
      />

      {/* Studio Wall Watermark — optically framed for mobile portrait, flip/landscape & desktop */}
      <div
        aria-hidden="true"
        className="ny-hero-watermark-wrap pointer-events-none absolute inset-0 flex justify-center"
      >
        <div
          ref={watermarkRef}
          className="ny-hero-watermark will-change-transform"
        >
          <Image
            src="/logo.svg"
            alt=""
            width={1080}
            height={402}
            priority
            unoptimized
            className="ny-brand-mark ny-hero-watermark__img h-auto max-w-none object-contain"
          />
        </div>
      </div>

      {/* Pure Interactive 3D Clothes Rack Display */}
      <div
        ref={stageRef}
        className="ny-rack-canvas relative z-10 h-full w-full cursor-grab active:cursor-grabbing"
      />

      {/* Classy Minimal Editorial Scroll Cue */}
      <AnimatePresence>
        {showScrollCue && (
          <motion.button
            type="button"
            onClick={handleScrollDown}
            aria-label="Scroll to Nairobi Edition lookbook"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
            transition={{
              duration: prefersReduced ? 0.2 : 0.65,
              delay: prefersReduced ? 0 : 0.35,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="ny-scroll-cue group absolute left-1/2 z-20 flex -translate-x-1/2 cursor-pointer flex-col items-center gap-2.5 px-4 py-1"
          >
            <span className="ny-display pl-[0.34em] text-[9px] font-medium uppercase tracking-[0.34em] transition-opacity duration-300 group-hover:opacity-100 sm:text-[10px]">
              Scroll
            </span>
            <span aria-hidden="true" className="ny-scroll-cue__line" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Dual-Theme Initial Loader */}
      <AnimatePresence>
        {!ready && !failed && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.15 : 0.45 }}
            className="absolute inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-[var(--bg)] text-[var(--fg)]"
          >
            <Image
              src="/logo.svg"
              alt="Nairobi Yetu"
              width={140}
              height={54}
              priority
              unoptimized
              className="ny-brand-mark h-12 w-auto opacity-90 sm:h-14"
            />
            <div className="h-0.5 w-44 overflow-hidden rounded-full bg-[var(--ny-line)]">
              <div
                className="h-full origin-left bg-[var(--fg-strong)] transition-transform duration-150"
                style={{ transform: `scaleX(${Math.max(0.06, loadPct / 100)})` }}
              />
            </div>
            <span className="ny-tnum text-[10px] uppercase tracking-[0.26em] text-[var(--fg-subtle)]">
              Pressing Showroom · {loadPct}%
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}