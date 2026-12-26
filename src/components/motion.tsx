"use client";
import { animate, motion, MotionConfig, useInView, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useEffect, useRef } from "react";

// Reveal and Slide follow Motion-Primitives' InView and AnimatedBackground; CountUp follows Magic UI's NumberTicker (both MIT, see THIRD_PARTY.md).
const OUT = [0.23, 1, 0.32, 1] as const;

/** Fades content up once, the first time it scrolls into view. */
export function Reveal({ children, className }: { children: React.ReactNode; className?: string }) {
  return <MotionConfig reducedMotion="user"><motion.div data-reveal className={className} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.5, ease: OUT }}>{children}</motion.div></MotionConfig>;
}

/** Drifts a floating card by a few pixels as the page scrolls, so it sits in front of the photo behind it. */
export function Depth({ by, children, className }: { by: number; children: React.ReactNode; className: string }) {
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 800], [0, useReducedMotion() ? 0 : -by]);
  return <motion.div className={className} style={{ y }}>{children}</motion.div>;
}

/** Like Depth, for cards further down the page: drifts from `by` pixels low to `by` pixels high while it crosses the screen. Only where cards float (lg up). */
export function Drift({ by, children, className }: { by: number; children: React.ReactNode; className: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const drift = useTransform(scrollYProgress, [0, 1], [`${by}px`, `${-by}px`]);
  return <motion.div ref={ref} className={`lg:motion-safe:translate-y-(--drift) ${className}`} style={{ "--drift": drift } as Record<string, typeof drift>}>{children}</motion.div>;
}

/** Counts up to a number once. The page is sent with the real number, so it reads right without scripts. */
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true });
  const still = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!seen || still || !el) return;
    const run = animate(0, value, { duration: 0.9, ease: OUT, onUpdate: (v) => { el.textContent = String(Math.round(v)); } });
    return () => { run.stop(); el.textContent = String(value); };
  }, [seen, still, value]);
  return <span ref={ref} className="inline-block text-right" style={{ minWidth: `${String(value).length}ch` }}>{value}</span>;
}

/** The fill of a score bar, sliding in once. */
export function Fill({ percent, className }: { percent: number; className: string }) {
  return <MotionConfig reducedMotion="user"><motion.span data-reveal className={`block h-full ${className}`} style={{ width: `${percent}%` }} initial={{ x: "-100%" }} whileInView={{ x: 0 }}
    viewport={{ once: true }} transition={{ duration: 0.9, ease: OUT }} /></MotionConfig>;
}

/** The highlight behind the picked item in a group. It slides from the last pick to the new one.
 * The item needs "relative isolate". */
export function Slide({ group, className }: { group: string; className: string }) {
  return <MotionConfig reducedMotion="user"><motion.span aria-hidden layoutId={group} className={`absolute inset-0 -z-10 ${className}`} transition={{ type: "spring", bounce: 0, duration: 0.3 }} /></MotionConfig>;
}
