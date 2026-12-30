import os from "node:os";
import { envNumber } from "./env";

/** Lets a few things run at once, first come first served. `most` is asked each time, so it can change along the way. */
export function pool(most: () => number) {
  const waiting: (() => void)[] = [];
  let running = 0;
  const next = () => { while (waiting.length && running < most()) { running++; waiting.shift()!(); } };
  return { next, async run<T>(fn: () => Promise<T>): Promise<T> {
    await new Promise<void>((ok) => { waiting.push(ok); next(); });
    try { return await fn(); } finally { running--; next(); }
  } };
}

const whole = (name: string, otherwise: number) => Math.min(32, Math.max(1, Math.floor(envNumber(name, otherwise))));
/** How many requests about one game may be with the AI at the same time. */
export const atOnce = () => whole("AUTOCLIP_AT_ONCE", 8);
/** How many FFmpegs may cut pictures at the same time. They run at low priority, so the site stays quick. */
export const cutsAtOnce = () => whole("AUTOCLIP_CUTS", Math.min(4, os.availableParallelism()));
/** Enough workers that the next stretches are being cut while earlier ones are on their way. */
export const workers = () => atOnce() + cutsAtOnce();

const cutting = pool(cutsAtOnce);
/** Waits for a turn to cut pictures, and reports how long the cutting itself took. */
export const cut = <T>(fn: () => Promise<T>, took?: (seconds: number) => void) => cutting.run(async () => {
  const began = performance.now();
  try { return await fn(); } finally { took?.((performance.now() - began) / 1000); }
});
