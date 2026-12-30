import fsp from "node:fs/promises";
import path from "node:path";
import { exec, FFMPEG, ffmpeg } from "./ffmpeg";
import { picTokens, type Asker, type Pic } from "./model";
import { cut } from "./pool";
import { isPlayType, RESULTS, SCOUT_LABELS, SHOTS, TURNOVERS, UNSURE, type PlayType, type ScoutLabel, type Sport, type Target } from "./sports";

// Looks for plays in game film. Knows nothing about the database, so the evaluation script runs exactly what the app does.

/** `times` are the seconds worth looking at, from `pace`. Without them, every second is. `onCut` hears how long each batch of pictures took to cut. */
export type Film = { file: string; duration: number; width: number; height: number; times?: number[]; onCut?: (seconds: number) => void;
  /** Set while `file` is an upload that's still being converted. `ready` gives the converted film, or null if that failed. The size above is the converted film's. */
  early?: { file: string; ready: Promise<string | null> }; gone?: boolean };
/** The video couldn't be converted, so there is nothing left to look at. */
export class FilmGone extends Error { constructor() { super("The video couldn't be converted."); } }
/** Waits for the converted film and moves over to it. */
async function converted(film: Film) {
  const file = await film.early?.ready;
  if (!file) throw new FilmGone();
  film.file = file;
}
/** Reads from the upload while it's being converted. If that doesn't work, or the upload is cleared away meanwhile, reads the converted film instead. */
export async function reading<T>(film: Film, read: (file: string, early: boolean) => Promise<T>): Promise<T> {
  for (;;) {
    if (film.gone) throw new FilmGone();
    const { file } = film, early = file === film.early?.file;
    try { return await read(file, early); } catch (e) {
      if (!early) throw e;
      if (film.file !== file) continue;
      console.warn("[autoclip] waiting for the converted video:", (e as Error).message);
      await converted(film);
    }
  }
}
/** Where a player is: when, how far across and down the picture from 0 to 1, and how sure the model is. */
export type Loc = { t: number; x: number; y: number; conf: number };
export type Find = { t: number; type: PlayType; confidence: number; jersey: string; note: string; loc: Loc | null };
export type Checked = Find & { keep: boolean; mine: "yes" | "no" | "unsure" };
export type Event = { t: number; start: number; end: number; labels: ScoutLabel[]; shot: string; turnover: string; result: string; confidence: number; jersey: string; note: string; loc: Loc | null;
  /** How much the scoreboard went up, as the first look read it. */
  points?: string };

const num = { type: "number" }, text = { type: "string" };
const pick = (list: readonly string[]) => ({ type: "string", enum: list });
const thing = (props: Record<string, unknown>) => ({ type: "object", additionalProperties: false, required: Object.keys(props), properties: props });
const listOf = (name: string, props: Record<string, unknown>) => thing({ [name]: { type: "array", items: thing(props) } });
const ids = (list: readonly (readonly [string, string])[]) => list.map(([id]) => id);
const PLACE = { location_seconds: num, x: num, y: num, location_confidence: num };
const EVENT = { labels: { type: "array", items: pick(SCOUT_LABELS.map((l) => l.id)) }, shot: pick(ids(SHOTS)), turnover: pick(ids(TURNOVERS)), result: pick(ids(RESULTS)), confidence: num, jersey: text, note: text };
/** What the scoreboard and the players say about a score, asked separately so a free throw can't pass as a basket. */
const SCORE = { free_throw: { type: "boolean" }, points: pick(["0", "1", "2", "3", "unseen"]), scored_by: pick(["scouted", "other", "unseen"]) };
type Score = { free_throw?: boolean; points?: string; scored_by?: string };

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const sure = (n: unknown) => clamp(Number(n) || 0, 0, 1);
export const jerseyOf = (s: unknown) => String(s ?? "").replace(/\D/g, "").slice(0, 3);
const note = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
const secs = (t: number) => `${+t.toFixed(1)}s`;

/** The picture size sent for a film: no longer than `long` on its long side, and never enlarged. */
export function frameSize(film: Pick<Film, "width" | "height">, long: number): [number, number] {
  const by = Math.min(1, long / Math.max(film.width, film.height)), even = (n: number) => Math.max(2, Math.round((n * by) / 2) * 2);
  return [even(film.width), even(film.height)];
}

// Well under Haiku's 100,000-token price step, with room for the instructions.
const TOKENS = 89_000, FRAMES = 100;
/** The moments of a stretch of film that get a picture. */
export function sampled(film: Film, fps: number, from: number, to: number) {
  return film.times?.filter((t) => t >= from && t < to) ?? Array.from({ length: Math.max(0, Math.ceil((to - from) * fps - 1e-6)) }, (_, i) => from + i / fps);
}

/** Splits film into stretches that each fit one request under 100,000 tokens. Neighbours share a few seconds, so a play on the line is seen whole. */
export function chunks(film: Film, sport: Sport, scout: boolean, from = 0, to = film.duration) {
  const { scan } = scout ? sport.scouting : sport.highlights, [w, h] = frameSize(film, scan.width);
  const most = Math.max(scan.overlap * 2, Math.min(FRAMES, Math.floor(TOKENS / picTokens(w, h)))), times = sampled(film, scan.fps, from, to), out: { start: number; end: number }[] = [];
  for (let i = 0; ; ) {
    const end = times[i + most] ?? to;
    out.push({ start: i ? times[i] : from, end });
    if (end >= to) return out;
    i = Math.max(i + 1, times.findIndex((t) => t >= end - scan.overlap));
  }
}

/** A still camera is what a timeout looks like, but also a free throw or a patient offense. No possession outlasts a 35-second shot clock, so past that it's a break. */
const PACE = { apart: 1.9, panning: 6, still: 3.5, slow: 5, longStill: 36, longSlow: 8, margin: 4, breakEvery: 10, slowEvery: 2 };
/** Turns how much the picture changed between moments into the seconds worth looking at. Undefined when the camera never moves, because then stillness says nothing. */
export function timesFrom(moves: { t: number; by: number }[], from: number, to: number): number[] | undefined {
  const middle = (list: { by: number }[]) => list.map((m) => m.by).sort((a, b) => a - b)[list.length >> 1] ?? 0, mid = middle(moves);
  if (moves.length < 30 || mid < PACE.panning) return undefined;
  // The middle of five, so one nudge of the camera or a cut doesn't end a quiet stretch.
  const calm = moves.map((_, i) => middle(moves.slice(Math.max(0, i - 2), i + 3)));
  const runs = (under: number, long: number) => {
    const out: [number, number][] = [];
    for (let i = 0; i < moves.length; i++) {
      if (calm[i] >= under) continue;
      const first = i;
      while (i + 1 < moves.length && calm[i + 1] < under) i++;
      if (moves[i].t - moves[first].t >= long) out.push([moves[first].t, moves[i].t]);
    }
    return out;
  };
  const slow = runs(Math.min(PACE.slow, mid * 0.55), PACE.longSlow), still = runs(Math.min(PACE.still, mid * 0.4), PACE.longStill), out: number[] = [];
  // A shot goes up just before the camera swings the other way, so the last seconds of a quiet stretch are seen in full.
  const inside = (list: [number, number][], t: number) => list.some(([a, b]) => t > a + PACE.margin && t < b - PACE.margin);
  for (let t = from; t < to; t++) if (!out.length || t - out.at(-1)! >= (inside(still, t) ? PACE.breakEvery : inside(slow, t) ? PACE.slowEvery : 1)) out.push(t);
  return out;
}

/** Finds timeouts and slow play by how much the picture moves, so they get fewer pictures. Runs here and costs nothing. */
export async function pace(film: Film, from = 0, to = film.duration): Promise<number[] | undefined> {
  const measure = async (quick: boolean) => {
    const said = await reading(film, (file, early) => exec(FFMPEG, ["-hide_banner", "-loglevel", "error", "-nostdin", "-threads", "4", ...(quick ? ["-skip_frame", "nokey"] : []), "-ss", from.toFixed(3), "-t", (to - from).toFixed(3), "-i", file, "-an",
      "-vf", `select='isnan(prev_selected_t)+gte(t-prev_selected_t,${PACE.apart})',scale=96:54,format=yuv420p,signalstats,metadata=mode=print:key=lavfi.signalstats.YDIF:file=-`, "-f", "null", "-"], { low: early ? "first" : true }));
    return [...said.matchAll(/pts_time:([\d.]+)\s+lavfi\.signalstats\.YDIF=([\d.]+)/g)].slice(1).map((m) => ({ t: from + Number(m[1]), by: Number(m[2]) }));
  };
  // Reading only the film's complete pictures takes seconds, but some films have too few of them.
  const quick = await measure(true);
  return timesFrom(quick.length * 3 >= to - from ? quick : await measure(false), from, to);
}

/** Takes pictures at moments that sit on a grid of `fps` a second, counted from the first. */
const grab = async (film: Film, times: number[], fps: number, dir: string, vf: string, size: [number, number], label: (t: number) => string) => !times.length ? [] : reading(film, (file, early) => cut(async () => {
  // Crops are placed by the converted film's size, and an upload can be bigger.
  const pics = await shoot(file, times, fps, dir, early && vf.startsWith("crop") ? `scale=${film.width}:${film.height},${vf}` : vf, size, label, early);
  if (early && pics.length < times.length && times[pics.length] < film.duration - 2) throw new Error(`only ${pics.length} of ${times.length} pictures could be read`);
  return pics;
}, film.onCut));
async function shoot(file: string, times: number[], fps: number, dir: string, vf: string, [w, h]: [number, number], label: (t: number) => string, early = false): Promise<Pic[]> {
  const at = await fsp.mkdtemp(path.join(dir, "f-"));
  try {
    const from = times[0], wanted = times.map((t) => `eq(n,${Math.round((t - from) * fps)})`).join("+");
    // Rounding up makes picture n the one on screen at exactly n/fps.
    await ffmpeg(["-threads", "1", "-ss", from.toFixed(3), "-t", (times.at(-1)! - from + 1 / fps).toFixed(3), "-i", file, "-an", "-vf", `fps=${fps}:start_time=0:round=up,select='${wanted}',${vf}`, "-fps_mode", "passthrough", "-threads", "1", "-q:v", "4", path.join(at, "%05d.jpg")], { low: early ? "first" : true });
    const files = (await fsp.readdir(at)).sort();
    return await Promise.all(files.map(async (f, i) => ({ label: label(times[i]), data: (await fsp.readFile(path.join(at, f))).toString("base64"), w, h })));
  } finally { await fsp.rm(at, { recursive: true, force: true }); }
}
/** Whether pictures can be cut straight from an upload, tried near its start, middle and end. */
export async function readable({ file, duration }: Film, dir: string) {
  if (!(duration > 5)) return false;
  try {
    const got = await Promise.all([0, duration / 2, duration - 4].map((t) => shoot(file, [Math.floor(t), Math.floor(t) + 1], 1, dir, "scale=320:-2", [320, 180], secs)));
    return got.every((p) => p.length === 2);
  } catch { return false; }
}
const frames = (film: Film, times: number[], fps: number, long: number, dir: string) => {
  const size = frameSize(film, long);
  return grab(film, times, fps, dir, `scale=${size[0]}:${size[1]}`, size, secs);
};
const half = (t: number) => Math.round(t * 2) / 2;
/** The pictures around one moment, large near it and small further out. `also` is a moment that has to be among the large ones. */
async function around(film: Film, t: number, v: Sport["highlights"]["verify"], dir: string, [near, far]: [number, number], also?: number) {
  const on = (list: readonly number[]) => list.map((by) => half(t) + by).filter((x) => x >= 0 && x < film.duration - 0.1);
  const close = [...new Set([...on(v.near), ...(also === undefined ? [] : [also])])].sort((a, b) => a - b), rest = on(v.far).filter((x) => !close.includes(x));
  const [a, b] = await Promise.all([frames(film, close, 2, near, dir), frames(film, rest, 2, far, dir)]);
  return { from: Math.min(...close, ...rest), to: Math.max(...close, ...rest), pics: [...a, ...b].sort((x, y) => parseFloat(x.label) - parseFloat(y.label)) };
}
const sized = (pics: Pic[]) => (pics.length ? `Every frame is ${pics[0].w} by ${pics[0].h} pixels.\n\n` : "");
/** Models place things best in pixels, so they answer in pixels and we store fractions. */
function place(p: { location_seconds: number; x: number; y: number; location_confidence: number }, pic: Pic | undefined, from: number, to: number): Loc | null {
  const conf = sure(p.location_confidence), t = Number(p.location_seconds);
  if (!pic || !conf || !(t >= from - 0.5 && t <= to + 0.5) || !(p.x >= 0 && p.x <= pic.w && p.y >= 0 && p.y <= pic.h)) return null;
  return { t: clamp(t, from, to), x: p.x / pic.w, y: p.y / pic.h, conf };
}

type Where = { film: Film; dir: string; sport: Sport; target: Target; ask: Asker; model: string };
/** What came back from one stretch of film. `ok` is false when the model gave no usable answer. */
type Seen<T> = { ok: boolean; refused: boolean; found: T[] };
const within = (t: number, from: number, to: number) => Number.isFinite(t) && t >= from - 1 && t <= to + 1;

export async function scan({ film, dir, sport, target, ask, model }: Where, start: number, end: number): Promise<Seen<Find>> {
  const set = sport.highlights, pics = await frames(film, sampled(film, set.scan.fps, start, end), set.scan.fps, set.scan.width, dir);
  if (!pics.length) return { ok: true, refused: false, found: [] };
  type Raw = { seconds: number; type: string; confidence: number; jersey: string; note: string; location_seconds: number; x: number; y: number; location_confidence: number };
  const r = await ask<{ plays: Raw[] }>("scan", { model, pics, prompt: sized(pics) + set.scanPrompt(target), effort: "medium", max: 8000,
    schema: listOf("plays", { seconds: num, type: pick(set.finds), confidence: num, jersey: text, note: text, ...PLACE }) });
  return { ok: !!r.data, refused: r.refused, found: (r.data?.plays ?? []).filter((p) => isPlayType(p.type) && within(p.seconds, start, end))
    .map((p) => ({ t: clamp(p.seconds, 0, film.duration), type: p.type as PlayType, confidence: sure(p.confidence), jersey: jerseyOf(p.jersey), note: note(p.note), loc: place(p, pics[0], start, end) })) };
}

/** One play seen twice, by two requests or a second apart, becomes one. The surest sighting wins. */
export function mergeFinds<T extends Find>(finds: T[], apart: number): T[] {
  const out: T[] = [];
  for (const f of [...finds].sort((a, b) => b.confidence - a.confidence)) {
    const same = out.find((o) => o.type === f.type && Math.abs(o.t - f.t) <= apart);
    if (!same) { out.push({ ...f }); continue; }
    same.jersey ||= f.jersey;
    same.loc ??= f.loc;
  }
  return out.sort((a, b) => a.t - b.t);
}

/** Which plays get their second look first: ones that are probably ours, then the surest. */
export function rank(f: Pick<Find, "jersey" | "confidence">, target: Target) {
  const ours = target.mode === "player" ? [target.jersey] : target.roster.split(/,\s*/);
  return (f.jersey && ours.includes(f.jersey) ? 2 : f.jersey ? 0 : 1) + f.confidence;
}

/** Looks again at one play, closer and with a stronger model. Null when there was no usable answer. */
export async function check({ film, dir, sport, target, ask, model }: Where, f: Find): Promise<Checked | null> {
  const { verify: v, ...set } = sport.highlights, spot = Math.max(0, half(f.t) - set.spotLead);
  const { pics, from, to } = await around(film, f.t, v, dir, [v.width, v.farWidth], spot), marked = pics.find((p) => p.label === secs(spot));
  if (!pics.length) return null;
  if (f.loc) {
    // A square around the player, a third of the picture's height or so, cut from the full-size film.
    const side = Math.round((Math.max(film.width, film.height) * 0.22) / 2) * 2, at = (n: number, all: number) => Math.round(clamp(n * all - side / 2, 0, Math.max(0, all - side)));
    const s = Math.min(side, film.width, film.height), a = Math.max(0, f.loc.t - 0.5);
    pics.push(...await grab(film, [a, a + 0.5, a + 1].filter((x) => x < film.duration), 2, dir, `crop=${s}:${s}:${at(f.loc.x, film.width)}:${at(f.loc.y, film.height)},scale=448:448`, [448, 448], (t) => `Close-up at ${secs(t)}`));
  }
  const r = await ask<{ keep: boolean; type: string; seconds: number; confidence: number; target: "yes" | "no" | "unsure"; jersey: string; note: string; x: number; y: number; location_confidence: number }>("check", {
    model, pics, prompt: (marked ? `The frame labeled ${marked.label} is ${marked.w} by ${marked.h} pixels.\n\n` : "") + set.verifyPrompt(target, { t: +f.t.toFixed(1), type: f.type, jersey: f.jersey, note: f.note }, spot), effort: "low", max: 6000,
    schema: thing({ keep: { type: "boolean" }, type: pick(set.finds), seconds: num, confidence: num, target: pick(["yes", "no", "unsure"]), jersey: text, note: text, x: num, y: num, location_confidence: num }) });
  const d = r.data;
  if (!d) return null;
  return { keep: !!d.keep, type: isPlayType(d.type) ? d.type : f.type, t: within(d.seconds, from, to) ? clamp(d.seconds, 0, film.duration) : f.t, confidence: sure(d.confidence),
    mine: ["yes", "no"].includes(d.target) ? d.target : "unsure", jersey: jerseyOf(d.jersey), note: note(d.note) || f.note, loc: place({ ...d, location_seconds: spot }, marked, from, to) };
}

/** Keeps a scouting clip between its shortest and longest, with the key moment inside. */
export function fitClip(t: number, start: number, end: number, duration: number, { pre, post, min, max }: Sport["scouting"]["clip"]) {
  if (!(start < t && end > t && end - start >= min)) { start = Math.min(start || Infinity, t - pre); end = Math.max(end || 0, t + post); }
  end = Math.min(end, t + max / 2);
  start = Math.max(start, end - max);
  return { start: Math.max(0, start), end: Math.min(duration, end) };
}

/** Details that go with labels the event doesn't have are dropped. */
export function tidyEvent<T extends Pick<Event, "labels" | "shot" | "turnover" | "result">>(e: T): T {
  const has = (l: ScoutLabel) => e.labels.includes(l), known = (list: readonly (readonly [string, string])[], v: string) => (ids(list).includes(v) ? v : "unknown");
  return { ...e, shot: has("scoring") || has("allowed") ? known(SHOTS, e.shot) : "", turnover: has("turnover") ? known(TURNOVERS, e.turnover) : "", result: has("fastbreak") ? known(RESULTS, e.result) : "" };
}
export const labelsOf = (v: unknown): ScoutLabel[] => {
  const got = SCOUT_LABELS.map((l) => l.id).filter((id) => Array.isArray(v) && v.includes(id));
  // A free throw is never a field goal too.
  return got.includes("freethrow") ? got.filter((l) => !BASKET.includes(l)) : got;
};
const BASKET: ScoutLabel[] = ["scoring", "allowed"];
const isBasket = (labels: ScoutLabel[]) => labels.some((l) => BASKET.includes(l)), field = (points?: string) => points === "2" || points === "3";
/** Holds the labels to the score. One point is always a free throw, and so are players lined up along the lane, unless the score went up by 2 or 3.
 * A free throw by the other team, or one that didn't count, isn't an event. `before` is what an earlier look read. */
export function byScore(labels: ScoutLabel[], s: Score, before = ""): ScoutLabel[] {
  if (labels.includes("freethrow")) return s.scored_by === "other" || s.points === "0" ? [] : labels;
  if (!isBasket(labels) || field(s.points) || !(s.points === "1" || s.free_throw || before === "1")) return labels;
  return labels.includes("scoring") && s.scored_by !== "other" && s.points !== "0" ? ["freethrow"] : [];
}
/** The first look's answer. Where both signs agree it's settled, and where only one does, the play gets a second look. */
function firstLook(labels: ScoutLabel[], s: Score) {
  const held = byScore(labels, s), same = held.join() === labels.join();
  return same || (s.free_throw && s.points === "1") ? { labels: held, doubt: false } : { labels, doubt: true };
}

export async function scout({ film, dir, sport, target, ask, model }: Where, start: number, end: number): Promise<Seen<Event>> {
  const set = sport.scouting, pics = await frames(film, sampled(film, set.scan.fps, start, end), set.scan.fps, set.scan.width, dir);
  if (!pics.length) return { ok: true, refused: false, found: [] };
  type Raw = Event & Score & { seconds: number; location_seconds: number; x: number; y: number; location_confidence: number };
  const r = await ask<{ events: Raw[] }>("scan", { model, pics, prompt: sized(pics) + set.scanPrompt(target), effort: "medium", max: 8000,
    schema: listOf("events", { seconds: num, start: num, end: num, ...EVENT, ...SCORE, ...PLACE }) });
  return { ok: !!r.data, refused: r.refused, found: (r.data?.events ?? []).filter((e) => within(e.seconds, start, end)).map((e) => {
    const t = clamp(e.seconds, 0, film.duration), { labels, doubt } = firstLook(labelsOf(e.labels), e);
    return tidyEvent({ t, ...fitClip(t, e.start, e.end, film.duration, set.clip), labels, shot: e.shot, turnover: e.turnover, result: e.result, points: e.points ?? "",
      confidence: Math.min(sure(e.confidence), doubt ? 0.5 : 1), jersey: jerseyOf(e.jersey), note: note(e.note), loc: place(e, pics[0], start, end) });
  }).filter((e) => e.labels.length) };
}

/** A basket on a fast break is one moment, even when two requests each saw half of it. */
export function mergeEvents(events: Event[], apart: number): Event[] {
  const out: Event[] = [], BREAK = ["scoring", "turnover"];
  const joins = (a: Event, b: Event) => a.labels.some((l) => b.labels.includes(l))
    || (a.labels.includes("fastbreak") && b.labels.some((l) => BREAK.includes(l))) || (b.labels.includes("fastbreak") && a.labels.some((l) => BREAK.includes(l)));
  for (const e of [...events].sort((a, b) => b.confidence - a.confidence)) {
    const same = out.find((o) => Math.abs(o.t - e.t) <= apart && joins(o, e));
    if (!same) { out.push({ ...e }); continue; }
    const better = (a: string, b: string) => (!a || a === "unknown" ? b || a : a);
    Object.assign(same, { labels: labelsOf([...same.labels, ...e.labels]), shot: better(same.shot, e.shot), turnover: better(same.turnover, e.turnover), result: better(same.result, e.result), jersey: same.jersey || e.jersey, loc: same.loc ?? e.loc, points: better(same.points === "unseen" ? "" : same.points ?? "", e.points ?? "") });
  }
  return out.sort((a, b) => a.t - b.t);
}

const ORDER: ScoutLabel[] = ["scoring", "turnover", "fastbreak", "allowed", "freethrow"];
/** The events worth a second look, most useful first: unsure ones, and baskets with no jersey. */
export const toCheck = <T extends Pick<Event, "labels" | "confidence" | "jersey" | "t">>(events: T[]) => {
  const at = (e: T) => Math.min(...e.labels.map((l) => ORDER.indexOf(l)));
  return events.filter((e) => e.confidence < UNSURE || (e.labels.includes("scoring") && !e.jersey)).sort((a, b) => at(a) - at(b) || a.t - b.t);
};

type Told = Pick<Event, "t" | "labels" | "jersey" | "note" | "points">;
export async function checkEvent({ film, dir, sport, target, ask, model }: Where, e: Told) {
  // Pictures cost the small model next to nothing, so it gets bigger ones.
  const { verify: v, ...set } = sport.scouting, { pics, from, to } = await around(film, e.t, v, dir, model.includes("haiku") ? [set.scan.width, v.width] : [v.width, v.farWidth]);
  if (!pics.length) return null;
  const [w, h] = frameSize(film, model.includes("haiku") ? set.scan.width : v.width);
  const { data: d } = await ask<Event & Score & { real: boolean; seconds: number; location_seconds: number; x: number; y: number; location_confidence: number }>("check", { model, pics, prompt: `The frames up to ${secs(half(e.t) + v.near.at(-1)!)} are ${w} by ${h} pixels. Later ones are smaller and only there for the score.\n\n` + set.verifyPrompt(target, { t: +e.t.toFixed(1), labels: e.labels, jersey: e.jersey, note: e.note }), effort: "low", max: 6000,
    schema: thing({ real: { type: "boolean" }, seconds: num, ...EVENT, ...SCORE, ...PLACE }) });
  if (!d) return null;
  const labels = byScore(labelsOf(d.labels), d, isBasket(e.labels) ? e.points : "");
  return { points: d.points ?? "", real: !!d.real && labels.length > 0, ...tidyEvent({ labels, shot: d.shot, turnover: d.turnover, result: d.result }), t: within(d.seconds, from, to) ? clamp(d.seconds, 0, film.duration) : e.t,
    confidence: sure(d.confidence), jersey: jerseyOf(d.jersey) || e.jersey, note: note(d.note) || e.note,
    loc: place(d, pics.find((p) => p.w === w), from, Math.min(to, half(e.t) + v.near.at(-1)!)) };
}

/** Reads the scorer's number from pieces of the film at its full size, where a number is about twice as big as in a whole picture. Empty unless it's clearly the scorer's. */
async function readScorer({ film, dir, target, ask, model }: Where, loc: Loc, what: string) {
  // Wide enough that a moving camera or a rough position still leaves the player inside.
  const side = Math.min(Math.round(Math.max(film.width, film.height) / 8) * 2, film.width, film.height), out = clamp(side, 448, 640), at = (n: number, all: number) => Math.round(clamp(n * all - side / 2, 0, all - side));
  const mid = half(loc.t), times = [-1, -0.5, 0, 0.5, 1].map((by) => mid + by).filter((t) => t >= 0 && t < film.duration - 0.1);
  const pics = await grab(film, times, 2, dir, `crop=${side}:${side}:${at(loc.x, film.width)}:${at(loc.y, film.height)},scale=${out}:${out}`, [out, out], secs);
  const { data } = await ask<{ jersey: string }>("jersey", { model, pics, effort: "low", max: 3000, schema: thing({ jersey: text }),
    prompt: `These are full-size pieces of basketball film, half a second apart, around the player who scored. The jersey is ${target.color}. What happened: ${what}\n\nFind the player in ${target.color} who takes the shot, usually near the middle at ${secs(mid)}, and follow them through the pictures. Give their jersey number if you can clearly read it in at least one. Give an empty string if you can't read it, or can't tell which player took the shot. Never give a teammate's number. Identify players only by jersey number and color.` });
  return jerseyOf(data?.jersey);
}

/** A second look by the small model, then the scorer's number from full-size crops. Where that doesn't settle it, the stronger model looks at the whole play too:
 * when the small one saw something else, wasn't sure, or nobody could agree on who scored. */
export async function recheck(where: Where, small: string, e: Told) {
  if (small === where.model) return checkEvent(where, e);
  const v = await checkEvent({ ...where, model: small }, e);
  // A free throw is only settled here when the scoreboard shows its one point.
  if (v?.real && v.confidence >= 0.6 && v.labels.join() === e.labels.join() && !(v.labels.includes("freethrow") && v.points !== "1")) {
    if (!v.labels.includes("scoring")) { if (v.jersey === e.jersey || !e.jersey) return v; }
    else {
      const read = v.loc ? await readScorer(where, v.loc, v.note) : "";
      if (read && (!v.jersey || v.jersey === read) && (!e.jersey || e.jersey === read)) return { ...v, jersey: read };
    }
  }
  const sure = await checkEvent(where, e);
  return sure?.real && sure.labels.includes("scoring") && !sure.jersey && sure.loc ? { ...sure, jersey: await readScorer(where, sure.loc, sure.note) } : sure;
}

/** Reads one player's number from a few close-ups of their shirt. Empty when it can't be read. */
export async function readJersey(ask: Asker, model: string, crops: Pic[], color: string) {
  const { data } = await ask<{ jersey: string }>("jersey", { model, pics: crops, effort: "low", max: 2000, schema: thing({ jersey: text }),
    prompt: `These are enlarged crops of one basketball player's shirt, a moment apart.${color ? ` The jersey is ${color}.` : ""} Give the jersey number if you can clearly read it, otherwise an empty string. Read only the number. Don't describe or identify the person.` });
  return jerseyOf(data?.jersey);
}
