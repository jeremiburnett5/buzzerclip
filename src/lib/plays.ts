import fsp from "node:fs/promises";
import path from "node:path";
import { exec, FFMPEG, ffmpeg } from "./ffmpeg";
import { OverBudget, picTokens, type Asker, type Pic } from "./model";
import { cut } from "./pool";
import { match, type Known } from "./score";
import type { Board } from "./board";
import { isPlayType, RESULTS, SCOUT_LABELS, SHOTS, TURNOVERS, UNSURE, type Look, type PlayType, type ScoutLabel, type Sport, type Target } from "./sports";

// Looks for plays in game film. Knows nothing about the database, so the evaluation script runs exactly what the app does.

/** `times` are the seconds worth looking at, from `pace`. Without them, every second is. `onCut` hears how long each batch of pictures took to cut. */
export type Film = { file: string; duration: number; width: number; height: number; times?: number[]; onCut?: (seconds: number) => void;
  /** Waited for before cutting, when finished pictures are piling up. */
  room?: () => Promise<void>;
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
export type Find = { t: number; type: PlayType; confidence: number; jersey: string; note: string; loc: Loc | null;
  /** What the scoreboard did for this play, when it could be read. */
  known?: Known | null };
export type Checked = Find & { keep: boolean; mine: "yes" | "no" | "unsure" };
export type Event = { t: number; start: number; end: number; labels: ScoutLabel[]; shot: string; turnover: string; result: string; confidence: number; jersey: string; note: string; loc: Loc | null;
  /** How much the scoreboard went up, as the first look read it. */
  points?: string;
  /** What the scoreboard did for this play, when the text reader could follow it. */
  known?: Known | null;
  /** The hoop has been watched for this one, so it needs no second look. */
  settled?: boolean };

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
  const { scan } = scout ? sport.scouting : sport.highlights;
  return split(film, scan, sampled(film, scan.fps, from, to), from, to);
}
function split(film: Film, scan: Sport["shots"]["scan"], times: number[], from: number, to: number) {
  const [w, h] = frameSize(film, scan.width), most = Math.max(scan.overlap * 2, Math.min(FRAMES, Math.floor(TOKENS / picTokens(w, h)))), out: { start: number; end: number }[] = [];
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
  await film.room?.();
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

const small = (model: string) => model.includes("haiku");
const boardOf = (k?: Known | null): Look["board"] => (k ? { ours: k.side === "ours", points: k.points, from: k.from, to: k.to } : undefined);
/** Looks again at one play, closer. Null when there was no usable answer. */
export async function check({ film, dir, sport, target, ask, model }: Where, f: Find, fresh = false): Promise<Checked | null> {
  const { verify: v, ...set } = sport.highlights, spot = Math.max(0, half(f.t) - set.spotLead);
  const { pics, from, to } = await around(film, f.t, v, dir, small(model) ? [v.sharpWidth, v.width] : [v.width, v.farWidth], spot), marked = pics.find((p) => p.label === secs(spot));
  if (!pics.length) return null;
  if (f.loc) {
    // A square around the player, a third of the picture's height or so, cut from the full-size film.
    const side = Math.round((Math.max(film.width, film.height) * 0.22) / 2) * 2, at = (n: number, all: number) => Math.round(clamp(n * all - side / 2, 0, Math.max(0, all - side)));
    const s = Math.min(side, film.width, film.height), a = Math.max(0, f.loc.t - 0.5);
    pics.push(...await grab(film, [a, a + 0.5, a + 1].filter((x) => x < film.duration), 2, dir, `crop=${s}:${s}:${at(f.loc.x, film.width)}:${at(f.loc.y, film.height)},scale=448:448`, [448, 448], (t) => `Close-up at ${secs(t)}`));
  }
  const r = await ask<{ keep: boolean; type: string; seconds: number; confidence: number; target: "yes" | "no" | "unsure"; jersey: string; note: string; x: number; y: number; location_confidence: number }>("check", {
    model, pics, prompt: (marked ? `The frame labeled ${marked.label} is ${marked.w} by ${marked.h} pixels.\n\n` : "") + set.verifyPrompt(target, { t: +f.t.toFixed(1), type: f.type, jersey: f.jersey, note: f.note }, spot, { fresh, board: boardOf(f.known) }), effort: fresh ? "medium" : "low", max: 6000,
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
/** The events worth a second look, most useful first: unsure ones, and scores with no jersey. */
export const toCheck = <T extends Pick<Event, "labels" | "confidence" | "jersey" | "t" | "settled">>(events: T[]) => {
  const at = (e: T) => Math.min(...e.labels.map((l) => ORDER.indexOf(l)));
  return events.filter((e) => !e.settled && (e.confidence < UNSURE || (!e.jersey && (e.labels.includes("scoring") || e.labels.includes("freethrow"))))).sort((a, b) => at(a) - at(b) || a.t - b.t);
};

type Told = Pick<Event, "t" | "labels" | "jersey" | "note" | "points" | "known"> & { confidence?: number; loc?: Loc | null };
export async function checkEvent({ film, dir, sport, target, ask, model }: Where, e: Told, fresh = false) {
  // Pictures cost the small model next to nothing, so it gets bigger ones.
  const { verify: v, ...set } = sport.scouting, { pics, from, to } = await around(film, e.t, v, dir, small(model) ? [v.sharpWidth, v.width] : [v.width, v.farWidth]);
  if (!pics.length) return null;
  const [w, h] = frameSize(film, small(model) ? v.sharpWidth : v.width);
  const { data: d } = await ask<Event & Score & { real: boolean; seconds: number; location_seconds: number; x: number; y: number; location_confidence: number }>("check", { model, pics, prompt: `The frames up to ${secs(half(e.t) + v.near.at(-1)!)} are ${w} by ${h} pixels. Later ones are smaller and only there for the score.\n\n` + set.verifyPrompt(target, { t: +e.t.toFixed(1), labels: e.labels, jersey: e.jersey, note: e.note }, { fresh, board: boardOf(e.known) }), effort: fresh ? "medium" : "low", max: 6000,
    schema: thing({ real: { type: "boolean" }, seconds: num, ...EVENT, ...SCORE, ...PLACE }) });
  if (!d) return null;
  const labels = byScore(labelsOf(d.labels), d, isBasket(e.labels) ? e.points : "");
  return { points: d.points ?? "", line: !!d.free_throw, read: jerseyOf(d.jersey), real: !!d.real && labels.length > 0, ...tidyEvent({ labels, shot: d.shot, turnover: d.turnover, result: d.result }), t: within(d.seconds, from, to) ? clamp(d.seconds, 0, film.duration) : e.t,
    confidence: sure(d.confidence), jersey: jerseyOf(d.jersey) || e.jersey, note: note(d.note) || e.note,
    loc: place(d, pics.find((p) => p.w === w), from, Math.min(to, half(e.t) + v.near.at(-1)!)) };
}

/** Where something is over time. Between two sightings it's taken to move evenly. */
type Path = { t: number; x: number; y: number }[];
function pathAt(path: Path, t: number) {
  const after = path.findIndex((p) => p.t >= t), b = path[after < 0 ? path.length - 1 : after], a = path[after < 1 ? (after < 0 ? path.length - 1 : 0) : after - 1], k = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}
/** Full-size pieces of the film that follow a path. `part` is how much of the picture's long side a piece shows. */
function follow(film: Film, path: Path, times: number[], fps: number, part: number, dir: string, label: (t: number) => string) {
  const side = Math.min(Math.round(Math.max(film.width, film.height) * part / 2) * 2, film.width, film.height), at = (n: number, all: number) => Math.round(clamp(n * all - side / 2, 0, all - side));
  const spots = times.map((t) => pathAt(path, t)), by = (list: number[]) => `'${list.map((v, i) => `${v}*eq(n,${i})`).join("+")}'`;
  return grab(film, times, fps, dir, `crop=${side}:${side}:${by(spots.map((s) => at(s.x, film.width)))}:${by(spots.map((s) => at(s.y, film.height)))},scale=448:448`, [448, 448], label);
}
type At = { seconds: number; x: number; y: number };
/** Pixel positions a model gave for something, in order, without impossible ones. */
const pathOf = (list: At[] | undefined, pic: Pic, from: number, to: number): Path => (list ?? []).filter((p) => p.seconds >= from - 0.3 && p.seconds <= to + 0.3 && p.x > 0 && p.x <= pic.w && p.y > 0 && p.y <= pic.h)
  .map((p) => ({ t: p.seconds, x: p.x / pic.w, y: p.y / pic.h })).sort((x, y) => x.t - y.t).filter((p, i, all) => !i || p.t > all[i - 1].t);
const PATH = { type: "array", items: thing({ seconds: num, x: num, y: num }) };

/** Reads a player's number from full-size pieces of the film that follow them, where a number is about twice as big as in a whole picture.
 * `shown` is false when the pieces don't show the player who made the play. */
async function readNumber({ film, dir, target, ask, model }: Where, p: Play, loc: Loc, path: Path, part: number) {
  const mid = half(loc.t), times = Array.from({ length: 12 }, (_, i) => mid - 2.5 + i / 2).filter((t) => t >= 0 && t < film.duration - 0.1 && t >= path[0].t - 1 && t <= path.at(-1)!.t + 1), shirt = target.color ? `in ${target.color}` : "from our team";
  const pics = await follow(film, path, times, 2, part, dir, secs);
  if (!pics.length) return { jersey: "", shown: false };
  const { data } = await ask<{ shown: boolean; jersey: string }>("jersey", { model, pics, effort: "low", max: 3000, schema: thing({ shown: { type: "boolean" }, jersey: text }),
    prompt: `These are full-size pieces of basketball film, half a second apart, that follow one player ${shirt}, who should be near the middle. What happened: ${p.what}\n\nThis should be the player who ${p.did}, near ${secs(mid)}. Set "shown" to true if the pictures show that player doing it, and false if it was someone else or you can't tell. Then follow that same player through all the pictures. The number is often hidden during the play and easy to read a second or two before or after, on the front or the back of the shirt. Give it if you can clearly read all of it in at least one picture. Look twice at whether it has one digit or two, because an arm or a fold can hide one. Give an empty string if you can't read it. Never give a teammate's number. Identify players only by jersey number and color.` });
  return { jersey: jerseyOf(data?.jersey), shown: !!data?.shown };
}

type Play = { t: number; what: string; did: string; known?: Known | null };
/** Finds who made a play and follows them for a few seconds on both sides of it. Models tend to point at the moment the score changes, when someone else is already standing there. */
async function findPlayer({ film, dir, target, ask, model }: Where, p: Play): Promise<{ loc: Loc | null; path: Path; jersey: string }> {
  // A board on the wall is read less often, so its change is less exact.
  const k = p.known, scored = k ? (k.to - k.from > 3 ? k.to - 1 : k.from) : null, start = half(scored === null ? p.t - 3 : scored - 6), times = Array.from({ length: scored === null ? 14 : 17 }, (_, i) => start + i / 2).filter((t) => t >= 0 && t < film.duration - 0.1);
  const pics = await frames(film, times, 2, small(model) ? 1280 : 960, dir), them = target.color ? `the team in ${target.color}` : "our team";
  if (!pics.length) return { loc: null, path: [], jersey: "" };
  const { data: d } = await ask<{ location_seconds: number; x: number; y: number; location_confidence: number; jersey: string; path: At[] }>("shooter", { model, pics, effort: small(model) ? "medium" : "low", max: 5000, schema: thing({ ...PLACE, path: PATH, jersey: text }),
    prompt: `${sized(pics)}These are frames of a basketball game, half a second apart, around a play near ${secs(p.t)}.${scored === null ? "" : ` The scoreboard changed at about ${secs(scored)}, so the play itself was before that, usually 1 to 4 seconds.`} What happened: ${p.what}\n\nFind the player on ${them} who ${p.did}. Follow the ball through the frames: it is the player holding it as it leaves their hands, not someone who passed, rebounded, or ran past afterward. In location_seconds give the frame where they still have the ball or have just let it go, with x and y at the middle of their body in pixels in that frame, and location_confidence from 0 to 1. Use a confidence of 0 if you can't tell which player it was.\n\nIn "path", follow that same player: for every frame where you can see them, before and after the play, give its time and the pixel position of the middle of their body. Leave out frames where you lose them.\n\nGive their jersey number only if you can clearly read it, otherwise an empty string. People on the bench or the sideline aren't playing. Identify players only by jersey number and color.` });
  const loc = d && place(d, pics[0], times[0], scored === null ? times.at(-1)! : scored + 0.5);
  if (!d || !loc) return { loc: null, path: [], jersey: "" };
  // A path that isn't where the player was at the play belongs to somebody else.
  const path = pathOf(d.path, pics[0], times[0], times.at(-1)!).filter((q) => Math.abs(q.t - loc.t) > 0.2 && Math.hypot(q.x - loc.x, q.y - loc.y) < 0.1 + 0.3 * Math.abs(q.t - loc.t));
  return { loc, path: [...path, loc].sort((x, y) => x.t - y.t), jersey: jerseyOf(d.jersey) };
}
/** Settles whose play it was. The spot has to be right first: the small model looks for the player on its own, and if that isn't where the closer look put them,
 * the stronger one looks. Then both read the number from full-size crops that follow the player. One reading by the small model is never enough, because a wrong number is worse than none.
 * If the crops turn out to show someone else, or no number, the stronger one finds the player again. `seen` says whether the crops showed that number. */
async function settleNumber(where: Where, cheap: Where, p: Play, at: Loc | null | undefined, had: [string, number][]) {
  let votes = new Map<string, number>(), crops: string[] = [];
  const add = (n: string, by: number) => { if (n) votes.set(n, (votes.get(n) ?? 0) + by); };
  const top = () => { const [a, b] = [...votes].sort((x, y) => y[1] - x[1]); return a && a[1] >= 2 && a[1] > (b?.[1] ?? 0) ? a[0] : ""; };
  const read = async (who: Awaited<ReturnType<typeof findPlayer>>) => {
    const get = (w: Where, part: number) => readNumber(w, p, who.loc!, who.path, part), both = await Promise.all([get(cheap, 0.14), get(cheap, 0.22)]);
    both.forEach((r) => { if (r.shown) { add(r.jersey, 1); crops.push(r.jersey); } });
    if (votes.size === 1 && (votes.get(top()) ?? 0) >= 3) return true;
    const big = await get(where, 0.17);
    if (big.shown) { add(big.jersey, 2); crops.push(big.jersey); }
    return big.shown;
  };
  const mine = await findPlayer(cheap, p), before = p.known ? p.known.from + 0.5 : p.t + 1.5, near = !!at && !!mine.loc && at.t <= before && Math.abs(at.t - mine.loc.t) <= 1.5 && Math.hypot(at.x - mine.loc.x, at.y - mine.loc.y) < 0.09;
  let who = mine, right = false;
  if (near) { had.forEach(([n, by]) => add(n, by)); add(mine.jersey, 1); right = await read(mine); }
  if (!near || !right || !top()) {
    const big = await findPlayer(where, p);
    if (big.loc) {
      // Numbers read off somebody in the wrong place don't count.
      if (!right) { votes = new Map(); crops = []; }
      who = big; add(big.jersey, 2); await read(big);
    } else if (!near) who = big;
  }
  const jersey = top();
  return { jersey, seen: !!jersey && crops.includes(jersey), loc: who.loc };
}

/** One shot, whether or not it went in. `fast` marks one on a fast break. */
export type Shot = { t: number; ours: boolean; kind: string; result: string; confidence: number; jersey: string; note: string; fast?: boolean };
const KINDS = [...ids(SHOTS), "freethrow"], isLine = (s: { kind: string }) => s.kind === "freethrow";
/** The moments that get a picture when looking for shots: two a second, but no more than usual while nothing happens. */
export function shotTimes(film: Film, fps: number, from: number, to: number) {
  return film.times ? sampled(film, 1, from, to).flatMap((t, i, all) => (all[i + 1] === undefined || all[i + 1] - t <= 1 ? Array.from({ length: fps }, (_, k) => t + k / fps).filter((x) => x < to) : [t])) : sampled(film, fps, from, to);
}
export const shotChunks = (film: Film, sport: Sport, from = 0, to = film.duration) => split(film, sport.shots.scan, shotTimes(film, sport.shots.scan.fps, from, to), from, to);
/** Lists every shot in a stretch of film, for games with no scoreboard to say when something went in. */
export async function shots({ film, dir, sport, target, ask, model }: Where, start: number, end: number): Promise<Seen<Shot>> {
  const { scan, listPrompt } = sport.shots, pics = await frames(film, shotTimes(film, scan.fps, start, end), scan.fps, scan.width, dir);
  if (!pics.length) return { ok: true, refused: false, found: [] };
  type Raw = { seconds: number; team: string; kind: string; result: string; confidence: number; jersey: string; note: string };
  const r = await ask<{ shots: Raw[] }>("scan", { model, pics, prompt: listPrompt(target), effort: "medium", max: 8000,
    schema: listOf("shots", { seconds: num, team: pick(["ours", "theirs"]), kind: pick(KINDS), result: pick(["made", "missed", "unknown"]), confidence: num, jersey: text, note: text }) });
  return { ok: !!r.data, refused: r.refused, found: (r.data?.shots ?? []).filter((s) => within(s.seconds, start, end)).map((s) => ({ t: clamp(s.seconds, 0, film.duration), ours: s.team === "ours", kind: KINDS.includes(s.kind) ? s.kind : "unknown", result: s.result, confidence: sure(s.confidence), jersey: jerseyOf(s.jersey), note: note(s.note) })) };
}
/** One shot seen by two requests, or by the usual first look as well, becomes one. `others` only add shots nobody listed, and details. */
export function mergeShots(list: Shot[], others: Shot[], apart: number): Shot[] {
  const out: Shot[] = [], add = (s: Shot, within: number) => {
    const same = out.filter((o) => o.ours === s.ours && Math.abs(o.t - s.t) <= within).sort((a, b) => Math.abs(a.t - s.t) - Math.abs(b.t - s.t))[0];
    if (!same) { out.push({ ...s }); return; }
    if (same.kind === "unknown") same.kind = s.kind;
    if (s.result === "made") same.result = "made";
    same.jersey ||= s.jersey; same.fast ||= s.fast;
  };
  for (const s of [...list].sort((a, b) => b.confidence - a.confidence)) add(s, apart);
  // The usual look names the moment a basket counted, a little after the shot.
  for (const s of others) add(s, 4);
  return out.sort((a, b) => a.t - b.t);
}

/** `open` is one nobody got to watch up close, kept because the first look thought it went in. */
export type Made = Shot & { loc: Loc | null; seen: boolean; open?: boolean };
/** A basket nobody got to label. Its team and kind are only what was said when it was found. */
export const unlabeled = (s: Shot): Made => ({ ...unwatched(s), open: false });
export const unwatched = (s: Shot): Made => ({ ...s, confidence: Math.min(s.confidence, 0.5), loc: null, seen: false, open: true });
type Hoops = { hoops: At[]; team: string; kind: string; location_seconds: number; x: number; y: number; location_confidence: number };
/** The hoop a shot goes at, and who takes it. */
async function spotShot(w: Where, t: number, wide: number[]) {
  const pics = await frames(w.film, wide, 2, small(w.model) ? 1280 : 960, w.dir);
  if (!pics.length) return null;
  const { data: d } = await w.ask<Hoops>("hoop", { model: w.model, pics, effort: small(w.model) ? "medium" : "low", max: 5000, prompt: sized(pics) + w.sport.shots.hoopPrompt(w.target, +t.toFixed(1)), schema: thing({ hoops: PATH, team: pick(["ours", "theirs", "unsure"]), kind: pick(KINDS), ...PLACE }) });
  return d && { hoop: pathOf(d.hoops, pics[0], wide[0], wide.at(-1)!), team: d.team, kind: d.kind, loc: place(d, pics[0], wide[0], wide.at(-1)!) };
}
type Spotted = NonNullable<Awaited<ReturnType<typeof spotShot>>>;
/** Out of money, what was seen so far still counts. */
const afford = <T>(p: Promise<T>) => p.catch((e) => { if (e instanceof OverBudget) return null; throw e; });
/** Whose basket it was, what kind, and for ours, who made it. Where the small model's look disagrees with what was said before, the stronger one settles it. Null for the other team's free throws. */
async function credit(where: Where, cheap: Where, s: Shot, at: Spotted, wide: number[], went: { t: number; confidence: number }): Promise<Made | null> {
  let ours = s.ours, kind = isLine(s) ? "freethrow" : at.kind !== "unknown" && s.kind === "unknown" ? at.kind : s.kind;
  const three = at.kind !== "unknown" && s.kind !== "unknown" && (at.kind === "three") !== (s.kind === "three");
  const doubt = (at.team !== "unsure" && (at.team === "ours") !== s.ours) || (at.kind !== "unknown" && isLine(s) !== (at.kind === "freethrow")) || (s.ours && three);
  if (doubt) {
    const strong = await afford(spotShot(where, s.t, wide));
    if (strong) { if (strong.team !== "unsure") ours = strong.team === "ours"; if (strong.kind !== "unknown") kind = strong.kind; at = strong; }
  }
  if (kind === "freethrow" && !ours) return null;
  const made: Made = { ...s, ...went, ours, kind, result: "made", jersey: "", loc: at.loc, seen: false };
  if (!ours) return made;
  const who = await afford(settleNumber(where, cheap, { t: at.loc?.t ?? s.t, what: s.note || "a made basket", did: kind === "freethrow" ? "took the free throw" : "took the shot that went in" }, at.loc, [[s.jersey, 1]]));
  return who ? { ...made, jersey: who.jersey, loc: who.loc ?? at.loc, seen: who.seen } : made;
}
/** Decides whether a shot went in by watching the hoop up close. The small model looks twice, at two sizes of close-up. If both clearly say the same, that settles it; otherwise the stronger one decides.
 * Null when it missed, or was a free throw by the other team. For a basket by our team it also reads who scored. */
export async function settleShot(where: Where, smaller: string, s: Shot): Promise<Made | null> {
  const { film, dir, sport, target } = where, cheap = { ...where, model: smaller }, from = Math.max(0, half(s.t) - 1), list = (a: number, b: number, by: number) => Array.from({ length: Math.round((b - a) / by) + 1 }, (_, i) => +(a + i * by).toFixed(2)).filter((t) => t < film.duration - 0.1);
  // Shots are often listed a few seconds early, so this runs on long enough to still see the ball come down.
  const end = from + 7, wide = list(from, end, 0.5);
  const locate = (w: Where) => spotShot(w, s.t, wide);
  let at = await locate(cheap);
  // Two sightings at least, so one bad guess can't send the close-ups somewhere else.
  if (!at || at.hoop.length < 2) at = await locate(where) ?? at;
  if (!at?.hoop.length) return null;
  const line = isLine(s) || at.kind === "freethrow", close = list(from, end, 0.2), after = list(end + 1, end + 7, 1.5), path = at.hoop;
  type Said = { went_in: string; confidence: number; seconds: number; note: string };
  const look = async (w: Where, part: number, effort: "low" | "medium") => {
    const [hoop, later] = await Promise.all([follow(film, path, close, 5, part, dir, (t) => `Hoop at ${secs(t)}`), frames(film, after, 2, small(w.model) ? 960 : 640, dir)]);
    const { data } = await w.ask<Said>("rim", { model: w.model, pics: [...hoop, ...later.map((p) => ({ ...p, label: `Later, at ${p.label}` }))], effort, max: 5000, prompt: sport.shots.rimPrompt(target, { t: +s.t.toFixed(1), ours: s.ours, line }), schema: thing({ went_in: pick(["yes", "no", "unsure"]), confidence: num, seconds: num, note: text }) });
    return data;
  };
  const [a, b] = await Promise.all([look(cheap, 0.22, "medium"), look(cheap, 0.15, "medium")]), same = a && b && a.went_in === b.went_in && a.went_in !== "unsure" && Math.min(sure(a.confidence), sure(b.confidence)) >= 0.75;
  const yes = [a, b].filter((x) => x?.went_in === "yes").length;
  if (!a && !b) throw new Error("No usable answer about this shot.");
  // Most listed shots never get near the ring. The stronger model only looks when one of these two saw the ball go in, or the first look did.
  if (!yes && s.result !== "made") return null;
  const said = same ? a : await afford(look(where, 0.18, "medium")), went = said?.went_in ?? "unsure";
  // With nobody able to tell, it's kept for a person to check only if the small model leaned that way.
  if (went === "no" || (went !== "yes" && !yes)) return null;
  return credit(where, cheap, s, at, wide, { t: said && within(said.seconds, from, end) ? clamp(said.seconds, from, end) : s.t + 1, confidence: went === "yes" ? Math.max(sure(said!.confidence), same ? 0.8 : 0) : 0.5 });
}
/** Labels a basket that something else has already seen go in at `s.t`: the team, the kind of shot and the jersey. */
export async function labelMake(where: Where, smaller: string, s: Shot): Promise<Made | null> {
  const cheap = { ...where, model: smaller }, up = Math.max(0, s.t - 1.5), from = half(Math.max(0, s.t - 5)), wide = Array.from({ length: 14 }, (_, i) => from + i / 2).filter((t) => t < where.film.duration - 0.1);
  const at = await spotShot(cheap, up, wide) ?? await spotShot(where, up, wide);
  if (!at) throw new Error("No usable answer about this basket.");
  return credit(where, cheap, { ...s, t: up }, at, wide, { t: s.t, confidence: s.confidence });
}
/** Two shots seconds apart can both show the same ball going in. The one that went up last before it did is the basket. */
export function oneEach<T extends { shot: number; made: Made }>(list: T[]): T[] {
  const out: T[] = [];
  for (const x of [...list].sort((a, b) => Math.abs(a.made.t - a.shot - 1) - Math.abs(b.made.t - b.shot - 1))) if (!out.some((o) => o.made.ours === x.made.ours && Math.abs(o.made.t - x.made.t) <= 3.5)) out.push(x);
  return out.sort((a, b) => a.made.t - b.made.t);
}

/** The baskets the usual first look listed, as shots to be looked at like the others. */
export const eventShots = (events: Event[]): Shot[] => events.filter((e) => isBasket(e.labels) || e.labels.includes("freethrow")).map((e) => ({ t: e.t, ours: !e.labels.includes("allowed") || e.labels.includes("scoring"), kind: e.labels.includes("freethrow") ? "freethrow" : e.shot || "unknown", result: "made", confidence: e.confidence, jersey: e.jersey, note: e.note, fast: e.labels.includes("fastbreak") }));
export const findShots = (finds: Find[]): Shot[] => finds.filter(isMade).map((f) => ({ t: f.t, ours: true, kind: f.type === "three" ? "three" : "unknown", result: "made", confidence: f.confidence, jersey: f.jersey, note: f.note }));
/** Puts the shots that went in where the first look's baskets were. They have had their closer look. */
export function shotEvents(events: Event[], made: Made[], duration: number, clip: Sport["scouting"]["clip"]): Event[] {
  const rest = events.filter((e) => !isBasket(e.labels) && !e.labels.includes("freethrow")), out = made.map((m): Event => {
    const labels = labelsOf(isLine(m) ? ["freethrow"] : [m.ours ? "scoring" : "allowed", ...(m.fast && m.ours ? ["fastbreak"] : [])]);
    return { t: m.t, ...fitClip(m.t, 0, 0, duration, clip), ...tidyEvent({ labels, shot: isLine(m) ? "" : m.kind, turnover: "", result: "made" }), confidence: m.confidence, jersey: m.jersey, note: m.note, loc: m.loc, points: isLine(m) ? "1" : m.kind === "three" ? "3" : "2", settled: !m.open };
  });
  // A fast break that ended in one of these baskets is the same moment.
  return [...rest.filter((e) => !(e.labels.join() === "fastbreak" && out.some((o) => { const same = o.labels.includes("scoring") && Math.abs(o.t - e.t) <= 5; if (same) Object.assign(o, tidyEvent({ ...o, labels: labelsOf([...o.labels, "fastbreak"]), result: "made" })); return same; }))), ...out].sort((a, b) => a.t - b.t);
}
/** The same for highlights. Free throws aren't highlights. */
export function shotFinds(made: Made[], target: Target): Checked[] {
  return made.filter((m) => m.ours && !isLine(m)).map((m) => ({ t: m.t, type: m.kind === "three" ? "three" : "finish", confidence: m.confidence, jersey: m.jersey, note: m.note, keep: true, mine: target.mode !== "player" ? "yes" : m.jersey ? (m.jersey === target.jersey ? "yes" : "no") : "unsure", loc: m.loc && !m.seen ? { ...m.loc, conf: Math.min(m.loc.conf, 0.75) } : m.loc }));
}

type Kind = ScoutLabel | "none";
const kindOf = (e: { labels: ScoutLabel[]; real?: boolean } | null): Kind => (!e || e.real === false ? "none" : (["scoring", "allowed", "freethrow", "turnover", "fastbreak"] as const).find((l) => e.labels.includes(l)) ?? "none");
/** What the scoreboard says a play was. A free throw by the other team isn't an event. */
function byBoard(labels: ScoutLabel[], k: Known): ScoutLabel[] {
  const rest = labels.filter((l) => l === "fastbreak" || (l === "turnover" && k.side === "theirs"));
  if (k.points === 1) return k.side === "ours" ? ["freethrow"] : rest;
  return labelsOf([k.side === "ours" ? "scoring" : "allowed", ...rest]);
}
const shotBy = (shot: string, points: number) => (points === 3 ? "three" : shot === "three" ? "unknown" : shot);

/** A second look at one scouting play. The small model decides wherever it can: when the scoreboard already says what happened, when it agrees with the first look,
 * or when a second opinion that isn't told what the others thought agrees with one of them. Otherwise the stronger model looks at the whole play.
 * Only the stronger one can throw out a play the first look was sure of. */
export async function recheck(where: Where, smaller: string, e: Told) {
  if (smaller === where.model) return checkEvent(where, e);
  const cheap = { ...where, model: smaller }, first = kindOf(e), settled = (v: Awaited<ReturnType<typeof checkEvent>>) => !!v && v.confidence >= 0.6;
  let v = await checkEvent(cheap, e), strong = false;
  if (e.known) {
    const k = e.known, labels = byBoard(v?.real ? v.labels : e.labels, k), near = v && v.t >= k.from - 12 && v.t <= k.to + 1;
    const said = v ?? { points: "", line: false, read: "", turnover: "", result: "", shot: "unknown", jersey: e.jersey, note: e.note, loc: null, confidence: 0, t: e.t, labels };
    v = { ...said, real: labels.length > 0, ...tidyEvent({ labels, shot: shotBy(said.shot, k.points), turnover: said.turnover, result: said.result }), points: String(k.points), t: near ? v!.t : e.t,
      // The score is certain, but a play nobody could point to may be off in time.
      confidence: v?.real && near ? Math.max(0.9, v.confidence) : (e.confidence ?? 0) >= UNSURE ? 0.8 : 0.6 };
  } else if (!(settled(v) && kindOf(v) === first && (first !== "freethrow" || v!.line || v!.points === "1"))) {
    const again = await checkEvent(cheap, e, true), a = kindOf(again), certain = (e.confidence ?? 1) >= UNSURE;
    const agreed = settled(again) && (((settled(v) || (a === "none" && !certain)) && a === kindOf(v)) || a === first) && !(a === "none" && certain) && !(a === "freethrow" && !again!.line && again!.points !== "1");
    if (agreed) v = again; else { v = await checkEvent(where, e); strong = true; }
  }
  if (!v?.real) return v;
  if (!v.labels.includes("scoring") && !v.labels.includes("freethrow")) return v;
  const line = v.labels.includes("freethrow"), who = await settleNumber(where, cheap, { t: v.t, what: v.note, did: line ? "took the free throw" : "took the shot that went in", known: e.known }, v.loc, [[e.jersey, 1], [v.read, strong ? 2 : 1]]);
  return { ...v, jersey: who.jersey, ...(who.loc && { loc: who.loc, ...(e.known && { t: who.loc.t }) }) };
}

/** The same for a highlight. For one player's reel, whose play it was comes down to the number in the crops. */
export async function recheckFind(where: Where, smaller: string, f: Find): Promise<Checked | null> {
  if (smaller === where.model) return check(where, f);
  const cheap = { ...where, model: smaller }, solo = where.target.mode === "player", says = (v: Checked) => (v.keep ? `${v.type} ${solo ? "" : v.mine}` : "none");
  const settled = (v: Checked | null) => !!v && v.confidence >= 0.6 && (!v.keep || solo || v.mine !== "unsure");
  let v = await check(cheap, f), strong = false;
  if (f.known) {
    const type = f.known.points === 3 ? "three" as const : "finish" as const, near = v && v.t >= f.known.from - 12 && v.t <= f.known.to + 1;
    v = { ...(v ?? { ...f, mine: "unsure" as const }), keep: true, type, t: near ? v!.t : f.t, mine: solo ? v?.mine ?? "unsure" : "yes", confidence: v?.keep && near ? Math.max(0.9, v.confidence) : 0.6 };
  } else if (!(settled(v) && (v!.keep ? v!.type === f.type : f.confidence < UNSURE))) {
    const again = await check(cheap, f, true);
    if (settled(again) && settled(v) && says(again!) === says(v!) && (again!.keep || f.confidence < UNSURE)) v = again;
    else if (settled(again) && again!.keep && again!.type === f.type) v = again;
    else { v = await check(where, f); strong = true; }
  }
  if (!v?.keep || (!solo && v.mine === "no")) return v;
  const who = await settleNumber(where, cheap, { t: v.t, what: v.note, did: v.type === "three" || v.type === "finish" ? "took the shot that went in" : "made that play", known: f.known }, v.loc, [[f.jersey, 1], [v.jersey, strong ? 2 : 1]]), { jersey, seen } = who, loc = who.loc ?? v.loc;
  // Without a number, only the stronger model's word that it followed the player counts.
  const mine = !solo ? v.mine : jersey ? (jersey === where.target.jersey ? "yes" as const : "no" as const) : strong || v.mine === "no" ? v.mine : "unsure" as const;
  // A circle is only drawn without asking when the crops at that spot showed the player's number.
  return { ...v, jersey, mine, loc: loc && !strong && !seen ? { ...loc, conf: Math.min(loc.conf, 0.75) } : loc };
}

const MISSED = "The score went up here.";
const isMade = (f: Find) => f.type === "three" || f.type === "finish";
/** Holds scouting plays to the scoreboard: right team, right points, nothing that never counted, and a play for every basket the first look didn't see. */
export function scoredEvents(events: Event[], board: Board, duration: number, clip: Sport["scouting"]["clip"]): Event[] {
  const scored = events.filter((e) => isBasket(e.labels) || e.labels.includes("freethrow")), m = match(scored.map((e) => ({ t: e.t, side: e.labels.includes("allowed") && !e.labels.includes("scoring") ? "theirs" as const : "ours" as const })), board, duration);
  if (!m) return events;
  const out: Event[] = events.filter((e) => !scored.includes(e));
  scored.forEach((e, i) => {
    const k = m.hit.get(i);
    if (k) {
      const labels = byBoard(e.labels, k), t = Math.min(e.t, k.to), same = labels.includes("allowed") === e.labels.includes("allowed");
      if (labels.length) out.push(tidyEvent({ ...e, t, labels, shot: shotBy(e.shot || "unknown", k.points), points: String(k.points), confidence: Math.max(0.9, e.confidence), known: k, ...(!same && { jersey: "", loc: null }) }));
    } else if (m.none.has(i)) {
      const labels = e.labels.filter((l) => !BASKET.includes(l) && l !== "freethrow");
      if (labels.length) out.push(tidyEvent({ ...e, labels, points: "0" }));
    } else out.push(m.vague.has(i) ? { ...e, confidence: Math.min(e.confidence, 0.5) } : e);
  });
  for (const k of m.missed) {
    const t = Math.max(0, k.from - 1.5), labels = byBoard([], k);
    if (labels.length) out.push({ t, ...fitClip(t, 0, 0, duration, clip), ...tidyEvent({ labels, shot: shotBy("unknown", k.points), turnover: "", result: "" }), confidence: 0.5, jersey: "", note: MISSED, loc: null, points: String(k.points), known: k });
  }
  return out.sort((a, b) => a.t - b.t);
}
/** The same for highlights, where only our team's plays are listed. */
export function scoredFinds(finds: Find[], board: Board, duration: number): Find[] {
  const made = isMade, scored = finds.filter(made), m = match(scored.map((f) => ({ t: f.t, side: "ours" as const })), board, duration);
  if (!m) return finds;
  const type = (k: Known) => (k.points === 3 ? "three" as const : "finish" as const), out = finds.filter((f) => !made(f));
  scored.forEach((f, i) => {
    const k = m.hit.get(i);
    if (k ? k.side === "ours" && k.points > 1 : !m.none.has(i)) out.push(k ? { ...f, t: Math.min(f.t, k.to), type: type(k), confidence: Math.max(0.9, f.confidence), known: k } : f);
  });
  for (const k of m.missed) if (k.side === "ours" && k.points > 1) out.push({ t: Math.max(0, k.from - 1.5), type: type(k), confidence: 0.5, jersey: "", note: MISSED, loc: null, known: k });
  return out.sort((a, b) => a.t - b.t);
}

/** Reads one player's number from a few close-ups of their shirt. Empty when it can't be read. */
export async function readJersey(ask: Asker, model: string, crops: Pic[], color: string) {
  const { data } = await ask<{ jersey: string }>("jersey", { model, pics: crops, effort: "low", max: 2000, schema: thing({ jersey: text }),
    prompt: `These are enlarged crops of one basketball player's shirt, a moment apart.${color ? ` The jersey is ${color}.` : ""} Give the jersey number if you can clearly read it, otherwise an empty string. Read only the number. Don't describe or identify the person.` });
  return jerseyOf(data?.jersey);
}
