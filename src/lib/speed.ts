/** When someone wants their plays: as soon as they can be found, or overnight at half the AI cost. Shared by the server and the browser. */
export const SPEEDS = [["fast", "Ready in about 20 minutes"], ["night", "Ready by morning"]] as const;
export type Speed = (typeof SPEEDS)[number][0];
export const isSpeed = (v: unknown): v is Speed => SPEEDS.some(([id]) => id === v);
