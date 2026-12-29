import fsp from "node:fs/promises";
import path from "node:path";
import { ffmpeg } from "./ffmpeg";
import { picTokens, type Asker, type Pic } from "./model";
import { isPlayType, RESULTS, SCOUT_LABELS, SHOTS, TURNOVERS, type PlayType, type ScoutLabel, type Sport, type Target } from "./sports";

// Looks for plays in game film. Knows nothing about the database, so the evaluation script runs exactly what the app does.

export type Film = { file: string; duration: number; width: number; height: number };
/** Where a player is: when, how far across and down the picture from 0 to 1, and how sure the model is. */
export type Loc = { t: number; x: number; y: number; conf: number };
export type Find = { t: number; type: PlayType; confidence: number; jersey: string; note: string; loc: Loc | null };
export type Checked = Find & { keep: boolean; mine: "yes" | "no" | "unsure" };
export type Event = { t: number; start: number; end: number; labels: ScoutLabel[]; shot: string; turnover: string; result: string; confidence: number; jersey: string; note: string; loc: Loc | null };

const num = { type: "number" }, text = { type: "string" };
const pick = (list: readonly string[]) => ({ type: "string", enum: list });
const thing = (props: Record<string, unknown>) => ({ type: "object", additionalProperties: false, required: Object.keys(props), properties: props });
const listOf = (name: string, props: Record<string, unknown>) => thing({ [name]: { type: "array", items: thing(props) } });
const ids = (list: readonly (readonly [string, string])[]) => list.map(([id]) => id);
const PLACE = { location_seconds: num, x: num, y: num, location_confidence: num };
const EVENT = { labels: { type: "array", items: pick(SCOUT_LABELS.map((l) => l.id)) }, shot: pick(ids(SHOTS)), turnover: pick(ids(TURNOVERS)), result: pick(ids(RESULTS)), confidence: num, jersey: text, note: text };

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
/** Splits film into stretches that each fit one request under 100,000 tokens. Neighbours share a few seconds, so a play on the line is seen whole. */
export function chunks(film: Film, sport: Sport, scout: boolean, from = 0, to = film.duration) {
  const { scan } = scout ? sport.scouting : sport.highlights, [w, h] = frameSize(film, scan.width);
  const len = Math.max(scan.overlap * 2, Math.min(FRAMES, Math.floor(TOKENS / picTokens(w, h))) / scan.fps), out: { start: number; end: number }[] = [];
  for (let start = from; ; start += len - scan.overlap) {
    const end = Math.min(to, start + len);
    out.push({ start, end });
    if (end >= to) return out;
  }
}

/** Takes pictures from the film at a steady rate. The first is at `from`. */
async function grab(film: Film, from: number, to: number, fps: number, dir: string, vf: string, [w, h]: [number, number], label: (t: number) => string): Promise<Pic[]> {
  const at = await fsp.mkdtemp(path.join(dir, "f-"));
  try {
    // Rounding up makes picture n the one on screen at exactly n/fps.
    await ffmpeg(["-threads", "1", "-ss", from.toFixed(3), "-t", (to - from).toFixed(3), "-i", film.file, "-an", "-vf", `fps=${fps}:start_time=0:round=up,${vf}`, "-threads", "1", "-q:v", "4", path.join(at, "%05d.jpg")], { low: true });
    const files = (await fsp.readdir(at)).sort();
    return await Promise.all(files.map(async (f, i) => ({ label: label(from + i / fps), data: (await fsp.readFile(path.join(at, f))).toString("base64"), w, h })));
  } finally { await fsp.rm(at, { recursive: true, force: true }); }
}
const frames = (film: Film, from: number, to: number, fps: number, long: number, dir: string) => {
  const size = frameSize(film, long);
  return grab(film, from, to, fps, dir, `scale=${size[0]}:${size[1]}`, size, secs);
};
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
  const set = sport.highlights, pics = await frames(film, start, end, set.scan.fps, set.scan.width, dir);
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
  const { verify: v, ...set } = sport.highlights, grid = (t: number) => Math.round(t * v.fps) / v.fps;
  const from = Math.max(0, grid(f.t - v.before)), to = Math.min(film.duration, f.t + v.after), spot = Math.max(from, grid(f.t - set.spotLead));
  const pics = await frames(film, from, to, v.fps, v.width, dir);
  if (!pics.length) return null;
  if (f.loc) {
    // A square around the player, a third of the picture's height or so, cut from the full-size film.
    const side = Math.round((Math.max(film.width, film.height) * 0.22) / 2) * 2, at = (n: number, all: number) => Math.round(clamp(n * all - side / 2, 0, Math.max(0, all - side)));
    const s = Math.min(side, film.width, film.height), a = Math.max(0, f.loc.t - 0.5);
    pics.push(...await grab(film, a, Math.min(film.duration, a + 1.1), 2, dir, `crop=${s}:${s}:${at(f.loc.x, film.width)}:${at(f.loc.y, film.height)},scale=448:448`, [448, 448], (t) => `Close-up at ${secs(t)}`));
  }
  const r = await ask<{ keep: boolean; type: string; seconds: number; confidence: number; target: "yes" | "no" | "unsure"; jersey: string; note: string; x: number; y: number; location_confidence: number }>("check", {
    model, pics, prompt: sized(pics) + set.verifyPrompt(target, { t: +f.t.toFixed(1), type: f.type, jersey: f.jersey, note: f.note }, spot), effort: "low", max: 6000,
    schema: thing({ keep: { type: "boolean" }, type: pick(set.finds), seconds: num, confidence: num, target: pick(["yes", "no", "unsure"]), jersey: text, note: text, x: num, y: num, location_confidence: num }) });
  const d = r.data;
  if (!d) return null;
  return { keep: !!d.keep, type: isPlayType(d.type) ? d.type : f.type, t: within(d.seconds, from, to) ? clamp(d.seconds, 0, film.duration) : f.t, confidence: sure(d.confidence),
    mine: ["yes", "no"].includes(d.target) ? d.target : "unsure", jersey: jerseyOf(d.jersey), note: note(d.note) || f.note, loc: place({ ...d, location_seconds: spot }, pics[0], from, to) };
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
  return got.includes("freethrow") ? got.filter((l) => l !== "scoring") : got;
};

export async function scout({ film, dir, sport, target, ask, model }: Where, start: number, end: number): Promise<Seen<Event>> {
  const set = sport.scouting, pics = await frames(film, start, end, set.scan.fps, set.scan.width, dir);
  if (!pics.length) return { ok: true, refused: false, found: [] };
  type Raw = Event & { seconds: number; location_seconds: number; x: number; y: number; location_confidence: number };
  const r = await ask<{ events: Raw[] }>("scan", { model, pics, prompt: sized(pics) + set.scanPrompt(target), effort: "medium", max: 8000,
    schema: listOf("events", { seconds: num, start: num, end: num, ...EVENT, ...PLACE }) });
  return { ok: !!r.data, refused: r.refused, found: (r.data?.events ?? []).filter((e) => within(e.seconds, start, end) && labelsOf(e.labels).length).map((e) => {
    const t = clamp(e.seconds, 0, film.duration);
    return tidyEvent({ t, ...fitClip(t, e.start, e.end, film.duration, set.clip), labels: labelsOf(e.labels), shot: e.shot, turnover: e.turnover, result: e.result,
      confidence: sure(e.confidence), jersey: jerseyOf(e.jersey), note: note(e.note), loc: place(e, pics[0], start, end) });
  }) };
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
    Object.assign(same, { labels: labelsOf([...same.labels, ...e.labels]), shot: better(same.shot, e.shot), turnover: better(same.turnover, e.turnover), result: better(same.result, e.result), jersey: same.jersey || e.jersey, loc: same.loc ?? e.loc });
  }
  return out.sort((a, b) => a.t - b.t);
}

/** Below this, a scouting clip is marked "Check this". */
export const UNSURE = 0.6;
const ORDER: ScoutLabel[] = ["scoring", "turnover", "fastbreak", "allowed", "freethrow"];
/** The events worth a second look, most useful first: unsure ones, and baskets with no jersey. */
export const toCheck = <T extends Pick<Event, "labels" | "confidence" | "jersey" | "t">>(events: T[]) => {
  const at = (e: T) => Math.min(...e.labels.map((l) => ORDER.indexOf(l)));
  return events.filter((e) => e.confidence < UNSURE || (e.labels.includes("scoring") && !e.jersey)).sort((a, b) => at(a) - at(b) || a.t - b.t);
};

export async function checkEvent({ film, dir, sport, target, ask, model }: Where, e: Pick<Event, "t" | "labels" | "jersey" | "note">) {
  const { verify: v, ...set } = sport.scouting, from = Math.max(0, Math.round((e.t - v.before) * v.fps) / v.fps), to = Math.min(film.duration, e.t + v.after);
  const pics = await frames(film, from, to, v.fps, v.width, dir);
  if (!pics.length) return null;
  const { data: d } = await ask<Event & { real: boolean; seconds: number }>("check", { model, pics, prompt: set.verifyPrompt(target, { t: +e.t.toFixed(1), labels: e.labels, jersey: e.jersey, note: e.note }), effort: "low", max: 6000,
    schema: thing({ real: { type: "boolean" }, seconds: num, ...EVENT }) });
  if (!d) return null;
  const labels = labelsOf(d.labels);
  return { real: !!d.real && labels.length > 0, ...tidyEvent({ labels, shot: d.shot, turnover: d.turnover, result: d.result }), t: within(d.seconds, from, to) ? clamp(d.seconds, 0, film.duration) : e.t,
    confidence: sure(d.confidence), jersey: jerseyOf(d.jersey) || e.jersey, note: note(d.note) || e.note };
}

/** Reads one player's number from a few close-ups of their shirt. Empty when it can't be read. */
export async function readJersey(ask: Asker, model: string, crops: Pic[], color: string) {
  const { data } = await ask<{ jersey: string }>("jersey", { model, pics: crops, effort: "low", max: 2000, schema: thing({ jersey: text }),
    prompt: `These are enlarged crops of one basketball player's shirt, a moment apart.${color ? ` The jersey is ${color}.` : ""} Give the jersey number if you can clearly read it, otherwise an empty string. Read only the number. Don't describe or identify the person.` });
  return jerseyOf(data?.jersey);
}
