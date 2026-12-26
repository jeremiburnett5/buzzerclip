"use client";
import { useEffect, useRef } from "react";

/** A silent background clip. It plays only while on screen, and stays hidden for people who ask for less motion. */
export function LoopVideo({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) el.play().catch(() => {}); else el.pause(); });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return <video ref={ref} src={src} muted loop playsInline preload="metadata" aria-hidden tabIndex={-1} className="absolute inset-0 size-full object-cover motion-reduce:hidden" />;
}
