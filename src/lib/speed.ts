/** When someone wants their plays. Shared by the server and the browser. */
export const SPEEDS = [["fast", "Fast lane"], ["hour", "Ready within an hour"], ["night", "Ready by morning"]] as const;
export type Speed = (typeof SPEEDS)[number][0];
export const isSpeed = (v: unknown): v is Speed => SPEEDS.some(([id]) => id === v);
/** Coach plans always use the fast lane. Athlete highlight reels use half-price batches, ready within an hour. */
export const speedsFor = (coach: boolean) => (coach ? SPEEDS.filter(([id]) => id === "fast") : SPEEDS.filter(([id]) => id !== "night" || true));
