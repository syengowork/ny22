"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import { LOOKBOOK_INTRO_PANELS } from "@/data/lookbook";

export function LookbookDuo() {
  const prefersReduced = useReducedMotion();

  return (
    <section
      aria-label="Nairobi Edition Visual Lookbook"
      className="ny-section relative w-full overflow-hidden"
    >
      <div className="grid w-full grid-cols-1 gap-1 md:h-[100svh] md:min-h-[640px] md:grid-cols-2">
        {LOOKBOOK_INTRO_PANELS.map((panel, idx) => {
          const zoom = panel.zoom ?? 1;

          return (
            <motion.div
              key={panel.id}
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{
                duration: prefersReduced ? 0.25 : 0.75,
                delay: prefersReduced ? 0 : idx * 0.08,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="ny-lookbook-panel relative aspect-[3/4] w-full overflow-hidden bg-[var(--ny-surface)] md:aspect-auto md:h-full"
            >
              <div
                style={
                  zoom !== 1
                    ? {
                        transform: `scale(${zoom})`,
                        transformOrigin: `${panel.focusX}% ${panel.focusY}%`,
                      }
                    : undefined
                }
                className="relative h-full w-full"
              >
                <Image
                  src={panel.imageSrc}
                  alt={panel.imageAlt}
                  fill
                  sizes="(min-width: 768px) 50vw, 100vw"
                  style={{ objectPosition: `${panel.focusX}% ${panel.focusY}%` }}
                  className="ny-lookbook-img object-cover brightness-[1.10] contrast-[1.06] saturate-[1.07]"
                />
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}