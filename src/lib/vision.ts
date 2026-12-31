import fsp from "node:fs/promises";
import path from "node:path";
import { env } from "./env";
import { ffmpeg } from "./ffmpeg";
import type { Pic } from "./model";
import { reading, type Film, type Loc } from "./plays";

// The optional player-tracking service in vision/. Everything works without it.

export const visionOn = () => !!env("VISION_URL") && !!env("VISION_SECRET");
const WAIT = () => Math.max(1, Number(env("VISION_TIMEOUT")) || 120) * 1000;

export type Tracked = {
  /** How sure the service is that it followed the right player, from 0 to 1. */
  confidence: number;
  track: number | null;
  team: "target" | "other" | "unsure";
  /** Boxes run from 0 to 1 across and down the picture. `t` counts from the start of the clip. */
  frames: { t: number; boxes: { id: number; x1: number; y1: number; x2: number; y2: number }[] }[];
  crops: { data: string; w: number; h: number }[];
};

// The service handles one clip at a time, so waiting there would only use up the time limit.
let line: Promise<unknown> = Promise.resolve();
function inLine<T>(send: () => Promise<T>) { const mine = line.then(send, send); line = mine.catch(() => {}); return mine; }

/** Follows a player through a few seconds of film. Times in the answer count from the start of the game. */
export async function follow(film: Film, dir: string, t: number, loc: Loc, jersey: string, color: string) {
  const from = Math.max(0, Math.min(t, loc.t) - 4), to = Math.min(film.duration, Math.max(t, loc.t) + 1.5), at = await fsp.mkdtemp(path.join(dir, "v-"));
  try {
    const clip = path.join(at, "clip.mp4");
    await reading(film, (file) => ffmpeg(["-threads", "1", "-ss", from.toFixed(3), "-t", (to - from).toFixed(3), "-i", file, "-an", "-vf", "scale='min(1280,iw)':-2,fps=15", "-threads", "1", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", clip], { low: true }));
    const form = new FormData();
    form.set("clip", new Blob([await fsp.readFile(clip)], { type: "video/mp4" }), "clip.mp4");
    for (const [k, v] of Object.entries({ t: loc.t - from, x: loc.x, y: loc.y, jersey, color })) form.set(k, String(v));
    const r = await inLine(() => fetch(`${env("VISION_URL")!.replace(/\/+$/, "")}/track`, { method: "POST", body: form, headers: { Authorization: `Bearer ${env("VISION_SECRET")}` }, signal: AbortSignal.timeout(WAIT()) }));
    if (!r.ok) throw new Error(`The tracking service answered ${r.status}.`);
    const got = (await r.json()) as Tracked;
    const boxes = got.frames.flatMap((f) => f.boxes.filter((b) => b.id === got.track).map((b) => ({ t: from + f.t, x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 })));
    return { ...got, path: boxes, pics: got.crops.slice(0, 6).map((c, i): Pic => ({ label: `Crop ${i + 1}`, ...c })) };
  } finally { await fsp.rm(at, { recursive: true, force: true }); }
}
