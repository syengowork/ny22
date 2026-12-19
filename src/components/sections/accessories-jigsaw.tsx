"use client";

import { useState } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import { ACCESSORIES_JIGSAW_CARDS } from "@/data/accessories-intro";

export function AccessoriesJigsaw() {
  const prefersReduced = useReducedMotion();
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  return (
    <section
      aria-label="Nairobi Yetu Headwear and Totes Lookbook Intro"
      className="ny-section ny-cv-auto relative w-full overflow-hidden px-1 py-1.5 md:px-1.5 md:py-2"
    >
      <div className="mx-auto w-full max-w-[1600px]">
        <div
          className={`ny-jigsaw ${hoveredId ? "has-hover" : ""}`}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") setHoveredId(null);
          }}
        >
          {ACCESSORIES_JIGSAW_CARDS.map((card, idx) => {
            const isActive = hoveredId === card.id;
            const sizesAttr =
              card.shape === "tall"
                ? "(min-width: 1600px) 640px, (min-width: 768px) 40vw, 42vw"
                : "(min-width: 1600px) 960px, (min-width: 768px) 60vw, 58vw";

            return (
              <motion.figure
                key={card.id}
                initial={
                  prefersReduced
                    ? { opacity: 0 }
                    : {
                        opacity: 0,
                        x: card.enterOffset.x,
                        y: card.enterOffset.y,
                      }
                }
                whileInView={
                  prefersReduced ? { opacity: 1 } : { opacity: 1, x: 0, y: 0 }
                }
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                  duration: prefersReduced ? 0.25 : 0.78,
                  delay: prefersReduced ? 0 : idx * 0.06,
                  ease: [0.16, 1, 0.3, 1],
                }}
                onPointerEnter={(e) => {
                  if (e.pointerType === "mouse") setHoveredId(card.id);
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType === "mouse") {
                    setHoveredId((prev) => (prev === card.id ? null : prev));
                  }
                }}
                className={`ny-jigsaw__card ny-jigsaw__card--${card.slot} ${
                  isActive ? "is-active" : ""
                }`}
              >
                <Image
                  src={card.imageSrc}
                  alt={card.imageAlt}
                  fill
                  sizes={sizesAttr}
                  style={{ objectPosition: card.objectPosition }}
                  className={`ny-jigsaw__img object-cover ${card.toneClass}`}
                />
              </motion.figure>
            );
          })}

          {/* Center Interlocking Keystone Emblem */}
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
            whileInView={prefersReduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{
              duration: prefersReduced ? 0.25 : 0.7,
              delay: prefersReduced ? 0 : 0.18,
              ease: [0.16, 1, 0.3, 1],
            }}
            aria-hidden="true"
            className="ny-jigsaw__keystone"
          >
            <Image
              src="/logo.svg"
              alt=""
              width={136}
              height={98}
              unoptimized
              className="ny-brand-mark h-auto w-[62%] max-w-[136px] object-contain opacity-90"
            />
            <span className="mt-2 hidden text-[9px] uppercase tracking-[0.32em] text-[var(--fg-soft)] md:block">
              047 · Essentials
            </span>
          </motion.div>
        </div>
      </div>
    </section>
  );
}