import { spawn } from "node:child_process";
import os from "node:os";
import { FFMPEG } from "./ffmpeg";
import { openReader, type Box, type Raw, type Reader } from "./ocr";
import { reading, type Film } from "./plays";

// Finds the score in the picture and follows it through the game, on this computer and for free. It looks for two numbers that
// sit side by side, or one above the other, and only ever go up. That's true of a TV graphic and of the board on a gym wall.

/** One team's score going up. It happened after `from`, when the old score was still showing, and by `to`. `side` is 0 for the left or upper number. */
export type Change = { side: 0 | 1; points: number; from: number; to: number };
export type Reading = { t: number; score: [number, number] };
export type Board = { changes: Change[]; readings: Reading[] };

type Word = Box & { text: string };
type Spot = Box & { seen: { i: number; v: number }[] };
/** A number whose place is counted from the game clock, in clock heights, for a board that moves around the picture. */
const CLOCK = /^\d{1,2}[:.]\d{1,2}$/, NUMBER = /^\d{1,3}$/;
const LOOKS = 24, SURE = 0.8;

/** Runs FFmpeg and hands over its raw pictures one at a time. */
async function pictures(args: string[], w: number, h: number, low: boolean, on: (p: Raw, i: number) => Promise<void>) {
  const p = spawn(FFMPEG, ["-hide_banner", "-loglevel", "error", "-nostdin", ...args, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  try { if (p.pid) os.setPriority(p.pid, low ? os.constants.priority.PRIORITY_LOW : os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* it already ended */ }
  const size = w * h * 3, ended = new Promise<number | null>((ok, no) => { p.on("error", no); p.on("close", ok); });
  let err = "", got: Buffer[] = [], have = 0, n = 0;
  ended.catch(() => {});
  p.stderr.on("data", (d) => { err = (err + d).slice(-1000); });
  try {
    for await (const d of p.stdout as AsyncIterable<Buffer>) {
      got.push(d); have += d.length;
      if (have < size) continue;
      let all = Buffer.concat(got);
      for (; all.length >= size; all = all.subarray(size)) await on({ px: all.subarray(0, size), w, h }, n++);
      got = [all]; have = all.length;
    }
    if (await ended) throw new Error(err.trim() || "FFmpeg stopped.");
  } finally { if (p.exitCode === null) p.kill(); }
  return n;
}

/** Takes the empty space off both ends of a box, so what's kept for later is the number and not the gap beside it. */
function tight(p: Raw, b: Box): Box {
  const x0 = Math.max(0, Math.floor(b.x)), x1 = Math.min(p.w, Math.ceil(b.x + b.w)), y0 = Math.max(0, Math.floor(b.y)), y1 = Math.min(p.h, Math.ceil(b.y + b.h)), range: number[] = [];
  for (let x = x0; x < x1; x++) {
    let low = 765, high = 0;
    for (let y = y0; y < y1; y++) { const i = (y * p.w + x) * 3, v = p.px[i] + p.px[i + 1] + p.px[i + 2]; if (v < low) low = v; if (v > high) high = v; }
    range.push(high - low);
  }
  const least = Math.max(...range) * 0.35, first = range.findIndex((v) => v >= least), last = range.findLastIndex((v) => v >= least), room = b.h * 0.1;
  if (first < 0) return b;
  const x = Math.max(b.x, x0 + first - room);
  return { ...b, x, w: Math.min(b.x + b.w, x0 + last + 1 + room) - x };
}

/** Everything written in one full picture. */
async function words(reader: Reader, p: Raw): Promise<Word[]> {
  const out: Word[] = [];
  const found = await reader.find(p);
  for (const all of found) {
    // A box can run on into its neighbour, and a 15 beside a clock at 5:23 would read as 155.
    const next = found.filter((x) => x !== all && Math.abs(x.y + x.h / 2 - all.y - all.h / 2) < all.h * 0.5 && x.x > all.x + all.h * 0.4 && x.x < all.x + all.w), b = { ...all, w: Math.min(all.w, ...next.map((x) => x.x - all.x)) };
    // Scores are short. Sponsors' names and tiny print aren't worth the time.
    if (b.h < p.h / 90 || b.w > b.h * 5) continue;
    const { text, sure } = await reader.read(p, b);
    if (sure >= SURE) out.push({ ...tight(p, b), text });
  }
  return out;
}

/** The longest run of readings that never goes down. */
function rising(seen: { v: number }[]) {
  const best = seen.map(() => 1);
  for (let i = 1; i < seen.length; i++) for (let j = 0; j < i; j++) if (seen[j].v <= seen[i].v) best[i] = Math.max(best[i], best[j] + 1);
  return Math.max(0, ...best);
}

/** The two numbers that behave like a score, out of everything read in pictures taken through the game. */
export function scoreSpots(looks: Word[][], minutes: number): [Spot, Spot] | null {
  const spots: Spot[] = [];
  looks.forEach((list, i) => {
    for (const { text, ...b } of list) {
      if (!NUMBER.test(text) || Number(text) > 199) continue;
      const near = (s: Box) => Math.abs(s.x + s.w / 2 - b.x - b.w / 2) < Math.max(s.h, b.h) * 0.6 && Math.abs(s.y + s.h / 2 - b.y - b.h / 2) < Math.max(s.h, b.h) * 0.4 && Math.max(s.h, b.h) / Math.min(s.h, b.h) < 1.5;
      const s = spots.find((x) => near(x) && x.seen.at(-1)!.i !== i);
      if (!s) { spots.push({ ...b, seen: [{ i, v: Number(text) }] }); continue; }
      const x = Math.min(s.x, b.x), y = Math.min(s.y, b.y);
      Object.assign(s, { x, y, w: Math.max(s.x + s.w, b.x + b.w) - x, h: Math.max(s.y + s.h, b.y + b.h) - y });
      s.seen.push({ i, v: Number(text) });
    }
  });
  const good = spots.filter((s) => s.seen.length >= Math.max(6, looks.length * 0.35) && rising(s.seen) >= s.seen.length * 0.85), last = (s: Spot) => s.seen.at(-1)!.v, up = (s: Spot) => last(s) - s.seen[0].v;
  let best: [Spot, Spot] | null = null;
  for (const a of good) for (const b of good) {
    if (a === b || Math.max(a.h, b.h) / Math.min(a.h, b.h) > 1.35) continue;
    const row = Math.abs(a.y + a.h / 2 - b.y - b.h / 2) < a.h * 0.5 && a.x < b.x, column = Math.abs(a.x + a.w / 2 - b.x - b.w / 2) < a.h && a.y < b.y;
    // A team fouls and quarters go up too, but never as far.
    if (!(row || column) || up(a) + up(b) < 4 || Math.max(up(a), up(b)) > minutes * 8 + 6) continue;
    if (!best || last(a) + last(b) > last(best[0]) + last(best[1])) best = [a, b];
  }
  return best;
}

/** Turns what was read over time into score changes. A number counts once it has been seen twice, so one bad reading changes nothing. */
export function changesFrom(raw: { t: number; score: [number | null, number | null] }[]): Board {
  const changes: Change[] = [], clean = [0, 1].map((side) => {
    const seen = raw.flatMap((r) => (r.score[side] === null ? [] : [{ t: r.t, v: r.score[side]! }])), held: { t: number; v: number }[] = [];
    let now: number | null = null, last = 0;
    for (let i = 0; i < seen.length; i++) {
      const { t, v } = seen[i], runs = (n: number, long = 0) => { let k = i; while (k + 1 < seen.length && seen[k + 1].v === v) k++; return k - i + 1 >= n && seen[k].t - t >= long; };
      if (v !== now) {
        // Going down, or up by more than one play can, is a misreading unless it stays that way.
        const odd = now !== null && (v < now || v - now > 3);
        if (!(odd ? runs(5, 20) : runs(2))) continue;
        if (now !== null && v > now) changes.push({ side: side as 0 | 1, points: v - now, from: last, to: t });
        now = v;
      }
      last = t;
      held.push({ t, v });
    }
    return new Map(held.map((h) => [h.t, h.v]));
  });
  return { changes: changes.sort((a, b) => a.to - b.to), readings: raw.flatMap((r) => { const a = clean[0].get(r.t), b = clean[1].get(r.t); return a === undefined || b === undefined ? [] : [{ t: r.t, score: [a, b] as [number, number] }]; }) };
}

/** Whether the film has a scoreboard. "unknown" means nobody could look, such as when the text reader can't run here. */
export type Sight = "yes" | "no" | "unknown";
/** Starts reading the score. `sighted` answers early, after a couple of dozen pictures, so nothing has to be paid for before it's known. */
export function watchBoard(film: Film, from = 0, to = film.duration) {
  let tell!: (s: Sight) => void;
  const sighted = new Promise<Sight>((ok) => { tell = ok; }), board = readBoard(film, from, to, (s) => tell(s));
  board.then((b) => tell(b ? "yes" : "no"), () => tell("unknown"));
  return { sighted, board };
}
/** Reads the score all through a stretch of film. Null when there's no scoreboard it can follow. */
export async function readBoard(film: Film, from = 0, to = film.duration, sight: (s: Sight) => void = () => {}): Promise<Board | null> {
  if (to - from < 60) return null;
  const reader = await openReader();
  if (!reader) { sight("unknown"); return null; }
  try {
    const { width: w, height: h } = film, even = (n: number) => Math.round(n / 2) * 2;
    const by = Math.min(1, 1920 / Math.max(w, h)), W = even(w * by), H = even(h * by), looks: Word[][] = [];
    for (let i = 0; i < LOOKS; i++) {
      const t = from + ((i + 0.5) * (to - from)) / LOOKS;
      await reading(film, (file, early) => pictures(["-threads", "2", "-ss", t.toFixed(3), "-i", file, "-an", "-frames:v", "1", "-vf", `scale=${W}:${H}`], W, H, !early, async (p) => { looks[i] = await words(reader, p); }));
      looks[i] ??= [];
    }
    const minutes = (to - from) / 60, still = scoreSpots(looks, minutes);
    if (still) sight("yes");
    if (still) return await follow(film, reader, still, [W, H], from, to);
    return await roam(film, reader, looks, [W, H], from, to);
  } finally { await reader.close(); }
}

/** The score sits still in the picture, so only that piece is read, and only when it changes. */
async function follow(film: Film, reader: Reader, spots: [Spot, Spot], [W, H]: [number, number], from: number, to: number) {
  const pad = (b: Box) => { const by = b.h * 0.25, x = Math.max(0, Math.floor(b.x - by)), y = Math.max(0, Math.floor(b.y - by * 0.4)); return { x, y, w: Math.min(W, Math.ceil(b.x + b.w + by)) - x, h: Math.min(H, Math.ceil(b.y + b.h + by * 0.4)) - y }; };
  const [a, b] = spots.map(pad), x = Math.min(a.x, b.x) & ~1, y = Math.min(a.y, b.y) & ~1, w = (Math.max(a.x + a.w, b.x + b.w) - x + 1) & ~1, h = (Math.max(a.y + a.h, b.y + b.h) - y + 1) & ~1;
  const boxes = [a, b].map((s) => ({ ...s, x: s.x - x, y: s.y - y }));
  const pass = (every: number, quick: boolean) => reading(film, async (file, early) => {
    const raw: { t: number; score: [number | null, number | null] }[] = [], times: number[] = [], was: { px: Uint8Array; v: number | null }[] = [];
    // The times come from a second pass that picks the same pictures, so nothing has to be guessed about how they're spaced.
    const pick = `select='isnan(prev_selected_t)+gte(t-prev_selected_t,${every})'`, input = ["-threads", "4", ...(quick ? ["-skip_frame", "nokey"] : []), "-ss", from.toFixed(3), "-t", (to - from).toFixed(3), "-i", file, "-an"];
    const timed = stamps([...input, "-vf", `${pick},scale=16:16,showinfo`, "-fps_mode", "passthrough"], !early, times);
    timed.catch(() => {});
    const n = await pictures([...input, "-vf", `${pick},scale=${W}:${H},crop=${w}:${h}:${x}:${y}`, "-fps_mode", "passthrough"], w, h, !early, async (p, i) => {
      const score = await Promise.all(boxes.map(async (s, k) => {
        const px = new Uint8Array(s.w * s.h * 3);
        for (let r = 0; r < s.h; r++) px.set(p.px.subarray(((s.y + r) * w + s.x) * 3, ((s.y + r) * w + s.x + s.w) * 3), r * s.w * 3);
        const old = was[k];
        let off = 0;
        if (old) for (let j = 0; j < px.length; j += 5) off += Math.abs(px[j] - old.px[j]);
        if (old && off / (px.length / 5) < 4) return old.v;
        const { text, sure } = await reader.read({ px, w: s.w, h: s.h }, { x: 0, y: 0, w: s.w, h: s.h }), v = sure >= SURE && NUMBER.test(text) ? Number(text) : null;
        was[k] = { px, v };
        return v;
      }));
      raw[i] = { t: 0, score: score as [number | null, number | null] };
    });
    await timed;
    if (times.length !== n) throw new Error(`${n} pictures but ${times.length} times`);
    return raw.map((r, i) => ({ ...r, t: from + times[i] }));
  });
  const quick = await pass(1.4, true);
  return changesFrom(quick.length * 3 >= to - from ? quick : await pass(1.9, false));
}

/** When each of those pictures was taken, counted from the start of the stretch. */
function stamps(args: string[], low: boolean, into: number[]) {
  return new Promise<void>((ok, no) => {
    const p = spawn(FFMPEG, ["-hide_banner", "-loglevel", "info", "-nostdin", ...args, "-f", "null", "-"], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    try { if (p.pid) os.setPriority(p.pid, low ? os.constants.priority.PRIORITY_LOW : os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* it already ended */ }
    let left = "";
    p.stderr.on("data", (d) => { const lines = (left + d).split("\n"); left = lines.pop()!; for (const l of lines) { const m = l.match(/Parsed_showinfo.*pts_time:\s*(-?[\d.]+)/); if (m) into.push(Number(m[1])); } });
    p.on("error", no); p.on("close", (code) => (code ? no(new Error("FFmpeg stopped.")) : ok()));
  });
}

/** A board on the wall moves as the camera turns, so it's looked for near the game clock, which it always sits beside. */
async function roam(film: Film, reader: Reader, looks: Word[][], [W, H]: [number, number], from: number, to: number): Promise<Board | null> {
  const minutes = (to - from) / 60, beside = (list: Word[]) => {
    const clock = list.filter((x) => CLOCK.test(x.text)).sort((a, b) => b.h - a.h)[0];
    return clock ? list.filter((x) => NUMBER.test(x.text)).map((x) => ({ text: x.text, x: ((x.x + x.w / 2 - clock.x - clock.w / 2) / clock.h) * 100 - (x.w / clock.h) * 50, y: ((x.y + x.h / 2 - clock.y - clock.h / 2) / clock.h) * 100 - (x.h / clock.h) * 50, w: (x.w / clock.h) * 100, h: (x.h / clock.h) * 100 })) : [];
  };
  // Not worth reading the whole game for a board that's hardly ever in view.
  if (looks.filter((l) => beside(l).length >= 2).length < LOOKS * 0.4) return null;
  const seen = Array.from({ length: Math.ceil((to - from) / 5) }, (_, i) => ({ t: from + i * 5, list: [] as Word[] }));
  let next = 0;
  const go = async () => { for (let s = seen[next++]; s; s = seen[next++]) { const { t } = s, at = s; await reading(film, (file, early) => pictures(["-threads", "2", "-ss", t.toFixed(3), "-i", file, "-an", "-frames:v", "1", "-vf", `scale=${W}:${H}`], W, H, !early, async (p) => { at.list = beside(await words(reader, p)); })); } };
  await Promise.all([go(), go(), go(), go()]);
  const spots = scoreSpots(seen.map((s) => s.list), minutes);
  if (!spots) return null;
  return changesFrom(seen.map(({ t }, i) => ({ t, score: spots.map((s) => s.seen.find((x) => x.i === i)?.v ?? null) as [number | null, number | null] })));
}
