"use client";

import { useEffect, useRef } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

function getHeaderOffset(selector: string): number {
  if (selector === "#showroom" || selector === "#main-content") return 0;
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue("--ny-topbar-h")
    .trim();
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) && parsed > 0 ? -Math.round(parsed) : -72;
}

export function SmoothScroll() {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let lenis: Lenis | null = null;
    let onScroll: (() => void) | null = null;
    let onTick: ((time: number) => void) | null = null;

    if (!reduced) {
      lenis = new Lenis({
        duration: 1.12,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        touchMultiplier: 1.0,
      });

      lenisRef.current = lenis;
      onScroll = () => ScrollTrigger.update();
      lenis.on("scroll", onScroll);

      onTick = (time: number) => {
        lenis?.raf(time * 1000);
      };
      gsap.ticker.add(onTick);
      gsap.ticker.lagSmoothing(0);
    }

    const scrollToTarget = (href: string) => {
      const dest = document.querySelector(href) as HTMLElement | null;
      if (!dest) return false;
      const offset = getHeaderOffset(href);

      if (lenis) {
        lenis.scrollTo(dest, { offset });
      } else {
        const top = Math.max(0, dest.getBoundingClientRect().top + window.scrollY + offset);
        window.scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
      }
      return true;
    };

    const onAnchorClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href^="#"]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || href === "#") return;
      if (scrollToTarget(href)) {
        e.preventDefault();
      }
    };

    // Programmatic smooth scroll hook for SiteNavigation / SiteFooter:
    // window.dispatchEvent(new CustomEvent("ny:scroll-to", { detail: "#jersey" }))
    const onScrollToEvent = (e: Event) => {
      const href = (e as CustomEvent<string>).detail;
      if (typeof href === "string" && href.startsWith("#")) {
        scrollToTarget(href);
      }
    };

    // Always enforce body scroll lock when drawers open, even under reduced-motion
    const onScrollLock = (e: Event) => {
      const locked = Boolean((e as CustomEvent<boolean>).detail);
      if (locked) {
        document.body.classList.add("is-locked");
        lenis?.stop();
      } else {
        document.body.classList.remove("is-locked");
        lenis?.start();
      }
    };

    const onResize = () => ScrollTrigger.refresh();

    document.addEventListener("click", onAnchorClick);
    window.addEventListener("ny:scroll-to", onScrollToEvent);
    window.addEventListener("ny:scroll-lock", onScrollLock);
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("ny:scroll-lock", onScrollLock);
      window.removeEventListener("ny:scroll-to", onScrollToEvent);
      document.removeEventListener("click", onAnchorClick);
      document.body.classList.remove("is-locked");
      if (onTick) gsap.ticker.remove(onTick);
      if (lenis && onScroll) lenis.off("scroll", onScroll);
      lenis?.destroy();
      lenisRef.current = null;
    };
  }, []);

  return null;
}