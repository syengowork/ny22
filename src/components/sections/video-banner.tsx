"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

interface VideoBannerProps {
  src?: string;
  /** Optional VP9/AV1 WebM source for smaller downloads on Chrome/Firefox */
  webmSrc?: string;
  poster?: string;
  /** Vertical focal point for object-cover framing (higher % reveals more lower content) */
  objectPosition?: string;
}

export function VideoBanner({
  src = "/media/video/campaign-banner.mp4",
  webmSrc,
  poster = "/media/video/campaign-banner-poster.webp",
  objectPosition = "50% 62%",
}: VideoBannerProps) {
  const prefersReduced = useReducedMotion();
  const sectionRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const inViewRef = useRef(false);
  const [shouldLoad, setShouldLoad] = useState(false);

  // 1. Lazy-attach video sources only when user scrolls within 450px of the banner
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const loadObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldLoad(true);
          loadObserver.disconnect();
        }
      },
      { rootMargin: "450px 0px", threshold: 0 }
    );

    loadObserver.observe(section);
    return () => loadObserver.disconnect();
  }, []);

  // 2. Strict play-in-view / pause-out-of-view + pause on hidden browser tab
  useEffect(() => {
    const section = sectionRef.current;
    const video = videoRef.current;
    if (!section || !video || !shouldLoad) return;

    video.defaultMuted = true;
    video.muted = true;

    if (prefersReduced) {
      video.pause();
      return;
    }

    const syncPlayback = () => {
      if (inViewRef.current && !document.hidden) {
        video.play().catch(() => {
          // Ignore transient autoplay interruptions
        });
      } else {
        video.pause();
      }
    };

    const playObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          inViewRef.current = entry.isIntersecting;
          syncPlayback();
        }
      },
      { rootMargin: "40px 0px", threshold: 0.08 }
    );

    const onVisibility = () => syncPlayback();

    playObserver.observe(section);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      playObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      video.pause();
    };
  }, [shouldLoad, prefersReduced]);

  return (
    <section
      ref={sectionRef}
      aria-label="Nairobi Yetu Campaign Film Banner"
      className="ny-section relative w-full overflow-hidden border-y border-[var(--ny-line)]"
    >
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{
          duration: prefersReduced ? 0.25 : 0.8,
          ease: [0.16, 1, 0.3, 1],
        }}
        className="relative aspect-video w-full overflow-hidden bg-[var(--ny-surface)] md:aspect-auto md:h-[72dvh] md:min-h-[540px] md:max-h-[780px] lg:h-[76dvh] lg:max-h-[840px]"
      >
        <video
          ref={videoRef}
          poster={poster}
          muted
          loop
          playsInline
          preload={shouldLoad ? "metadata" : "none"}
          style={{ objectPosition }}
          className="h-full w-full object-cover"
        >
          {shouldLoad && webmSrc && <source src={webmSrc} type="video/webm" />}
          {shouldLoad && <source src={src} type="video/mp4" />}
        </video>
      </motion.div>
    </section>
  );
}