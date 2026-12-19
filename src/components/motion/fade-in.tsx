"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

interface FadeInProps {
  children: ReactNode;
  as?: "div" | "header" | "section" | "article" | "figure";
  delay?: number;
  duration?: number;
  x?: number;
  y?: number;
  amount?: number;
  className?: string;
}

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function FadeIn({
  children,
  as = "div",
  delay = 0,
  duration = 0.65,
  x = 0,
  y = 20,
  amount = 0.2,
  className,
}: FadeInProps) {
  const prefersReduced = useReducedMotion();

  const initial = prefersReduced ? { opacity: 0 } : { opacity: 0, x, y };
  const whileInView = prefersReduced ? { opacity: 1 } : { opacity: 1, x: 0, y: 0 };
  const transition = prefersReduced
    ? { duration: 0.25, delay: 0 }
    : { duration, delay, ease: EASE_OUT };

  switch (as) {
    case "header":
      return (
        <motion.header
          initial={initial}
          whileInView={whileInView}
          viewport={{ once: true, amount }}
          transition={transition}
          className={className}
        >
          {children}
        </motion.header>
      );
    case "section":
      return (
        <motion.section
          initial={initial}
          whileInView={whileInView}
          viewport={{ once: true, amount }}
          transition={transition}
          className={className}
        >
          {children}
        </motion.section>
      );
    case "article":
      return (
        <motion.article
          initial={initial}
          whileInView={whileInView}
          viewport={{ once: true, amount }}
          transition={transition}
          className={className}
        >
          {children}
        </motion.article>
      );
    case "figure":
      return (
        <motion.figure
          initial={initial}
          whileInView={whileInView}
          viewport={{ once: true, amount }}
          transition={transition}
          className={className}
        >
          {children}
        </motion.figure>
      );
    default:
      return (
        <motion.div
          initial={initial}
          whileInView={whileInView}
          viewport={{ once: true, amount }}
          transition={transition}
          className={className}
        >
          {children}
        </motion.div>
      );
  }
}