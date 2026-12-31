import { randomUUID } from "node:crypto";
import fsp from "node:fs/promises";
import path from "node:path";
import { costOf, textTokens } from "./cost";
import { env, envNumber } from "./env";
import { ffmpeg } from "./ffmpeg";
import type { Call, Till } from "./model";
import { reading, type Film, type Shot } from "./plays";
import { cut } from "./pool";
import type { Target } from "./sports";

// An experiment, off by default: for film with no scoreboard, Google's Gemini watches the video itself and lists every made basket and free throw.
// It gets short silent pieces of the game, which are deleted at Google as soon as each one has been watched.

export const geminiModel = () => env("NOBOARD_MODEL") || "gemini-3.8-flash";
/** What looks for baskets in film with no scoreboard. Normally nothing does, since that film isn't searched. "claude" is the older search through still frames, which found too little for what it cost. */
export function finder(): "gemini" | "claude" | "" {
  const said = (env("NOBOARD_FINDER") ?? "").trim().toLowerCase();
  if (said === "gemini" && !process.env.GEMINI_API_KEY) { console.warn("[gemini] TAPD_NOBOARD_FINDER is gemini, but GEMINI_API_KEY is empty."); return ""; }
  return said === "gemini" || said === "claude" ? said : "";
}
/** Pictures per second. A ball is in the net for well under half a second, so Google's usual one a second would miss most of it. */
const fps = () => Math.min(24, Math.max(1, envNumber("NOBOARD_FPS", 3)));
/** How closely Gemini looks at each picture: "high" is 280 tokens, "low" is 70 and costs about a quarter. */
const detail = () => ((env("NOBOARD_DETAIL") ?? "").trim().toLowerCase() === "low" ? "low" : "high"), frameTokens = () => (detail() === "low" ? 70 : 280);
const PIECE = 120, OVERLAP = 6, ANSWER = 16_000, AT_ONCE = 3;
const site = () => (env("GEMINI_URL") || "https://generativelanguage.googleapis.com").replace(/\/$/, "");

/** Google turned the request down in a way that trying again won't fix, such as a wrong key or no credit. */
export class Refused extends Error {}
const sleep = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms)), tidy = (s: string) => { const key = process.env.GEMINI_API_KEY; return (key ? s.replaceAll(key, "[key]") : s).slice(0, 300); };

/** One request to Google, tried again when it's busy. `once` is for a request that may be billed even if the answer never arrives. */
async function send(url: string, init: RequestInit & { headers?: Record<string, string> }, { onRetry, once }: { onRetry?: () => void; once?: boolean } = {}) {
  for (let tries = 0; ; tries++) {
    let res: Response | null = null, why = "";
    try {
      res = await fetch(url, { ...init, headers: { "x-goog-api-key": process.env.GEMINI_API_KEY!, ...init.headers }, signal: AbortSignal.timeout(280_000) });
      if (res.ok) return res;
      why = `${res.status} ${tidy(await res.text())}`;
    } catch (e) { why = tidy((e as Error).message); if (once) throw new Error(`Gemini didn't answer: ${why}`); }
    if (res && [400, 401, 402, 403, 404].includes(res.status)) throw new Refused(`Gemini refused the request: ${why}`);
    if (tries >= 5) throw new Error(`Gemini didn't answer: ${why}`);
    onRetry?.();
    await sleep(Math.min(60_000, 1000 * 2 ** tries) * (0.75 + Math.random() / 2));
  }
}

type Up = { name: string; uri: string; state: string };
async function upload(data: Buffer): Promise<Up> {
  const start = await send(`${site()}/upload/v1beta/files`, { method: "POST", body: JSON.stringify({ file: { display_name: `piece-${randomUUID()}` } }),
    headers: { "content-type": "application/json", "x-goog-upload-protocol": "resumable", "x-goog-upload-command": "start", "x-goog-upload-header-content-length": String(data.length), "x-goog-upload-header-content-type": "video/mp4" } });
  const to = start.headers.get("x-goog-upload-url");
  if (!to) throw new Error("Gemini gave no address to upload to.");
  const res = await send(to, { method: "POST", body: new Uint8Array(data), headers: { "x-goog-upload-offset": "0", "x-goog-upload-command": "upload, finalize" } });
  return ((await res.json()) as { file: Up }).file;
}
const about = (name: string) => `${site()}/v1beta/${name}`;
async function ready(up: Up) {
  for (let i = 0; up.state !== "ACTIVE"; i++) {
    if (up.state === "FAILED" || i > 150) throw new Error("Gemini couldn't read the video.");
    await sleep(2000);
    up = (await (await send(about(up.name), {})).json()) as Up;
  }
}

/** The most one piece can cost. */
export const pieceCost = (target: Target, length: number) => costOf(geminiModel(), { input: Math.ceil(length * fps() + 1) * (frameTokens() + 12) + textTokens(prompt(target, length)) + textTokens(JSON.stringify(SCHEMA)) + 500, output: ANSWER });
/** The pieces of film to send. They overlap a little, so a shot on a seam is whole in one of them. */
export function pieces(from: number, to: number) {
  const out: { start: number; end: number }[] = [];
  for (let start = from; ; start += PIECE - OVERLAP) { const end = Math.min(to, start + PIECE); out.push({ start, end }); if (end >= to) return out; }
}

const prompt = (t: Target, length: number) => `This is ${Math.round(length)} seconds of a basketball game, with no sound and no scoreboard to read. Find every time the ball goes through the hoop: every made basket and every made free throw, by either team.

Watch the whole video from start to end, at both hoops. Follow the ball on every shot, layup, dunk, tip-in and free throw. It went in if it drops through the ring and the net moves or the ball shows below it. What happens next helps: after a made basket the other team takes the ball out from behind the line under that hoop, and after a miss the players fight for the rebound. Quick layups and putbacks are easy to miss, so look at every drive to the hoop.

Leave out misses, blocked shots, warmups, replays, and shots taken after a whistle. If a shot probably went in but you can't be sure, list it with a lower confidence.

One team wears ${t.color || "the home"} jerseys${t.color ? "" : ` and has number ${t.jersey}`}: call them "ours", and the other team "theirs".

For each one give:
- "time": when the ball goes through the ring, counted from the start of this video, as MM:SS.s, such as 01:07.5
- "team": "ours", "theirs" or "unsure", for the team that shot it
- "kind": "freethrow" if the other players stand lined up along the lane and nobody guards the shooter, "three" for a shot from behind the arc, "rim" for a layup, dunk or tip-in, "midrange" for any other basket, or "unknown". List each made free throw on its own.
- "confidence": from 0 to 1, how sure you are that it went in
- "note": a few words on what you saw. Tell players apart only by jersey number and color.`;
const text = { type: "string" }, pick = (list: string[]) => ({ ...text, enum: list });
const ROW = { time: text, team: pick(["ours", "theirs", "unsure"]), kind: pick(["freethrow", "three", "rim", "midrange", "unknown"]), confidence: { type: "number" }, note: text };
const SCHEMA = { type: "object", required: ["makes"], properties: { makes: { type: "array", items: { type: "object", required: Object.keys(ROW), properties: ROW } } } };

/** "01:07.5" as seconds. */
export function secondsOf(time: string) {
  const n = String(time).trim().split(":").map(Number);
  return n.length && n.length <= 3 && n.every((x) => Number.isFinite(x) && x >= 0) ? n.reduce((a, b) => a * 60 + b, 0) : NaN;
}

type Reply = { status: string; steps?: { type: string; content?: { type: string; text?: string }[] }[]; usage?: { total_input_tokens?: number; total_output_tokens?: number; total_thought_tokens?: number; total_tool_use_tokens?: number } };
type Watch = { film: Film; dir: string; target: Target; till: Till; onCall?: (c: Call) => void };
let busy = 0;
const line: (() => void)[] = [];
/** A few at a time: each piece is a big request. */
async function turn<T>(fn: () => Promise<T>) {
  if (busy >= AT_ONCE) await new Promise<void>((ok) => line.push(ok)); else busy++;
  try { return await fn(); } finally { const next = line.shift(); if (next) next(); else busy--; }
}

/** Every shot that went in between two moments, in seconds of the whole film. */
export const watch = ({ film, dir, target, till, onCall }: Watch, start: number, end: number): Promise<Shot[]> => turn(async () => {
  const model = geminiModel(), clip = path.join(dir, `${randomUUID()}.mp4`), length = end - start, asked = prompt(target, length);
  const call: Call = { stage: "watch", model, pictures: Math.round(length * fps()), mb: 0, upload: 0, wait: 0, queued: 0, retries: 0 }, onRetry = () => { call.retries++; };
  let up: Up | null = null;
  try {
    // 720 lines is more than Gemini keeps of each picture. The sound isn't needed, so it never leaves here.
    await cut(() => reading(film, (file, early) => ffmpeg(["-ss", start.toFixed(3), "-t", length.toFixed(3), "-i", file, "-an", "-sn", "-dn", "-map_metadata", "-1", "-vf", "scale='if(gt(iw,ih),-2,min(720,iw))':'if(gt(iw,ih),min(720,ih),-2)',format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-movflags", "+faststart", clip], { low: !early })), film.onCut);
    const data = await fsp.readFile(clip);
    call.mb = data.length / 1e6;
    let began = performance.now();
    up = await upload(data);
    await ready(up);
    call.upload = (performance.now() - began) / 1000;
    for (let go = 0; ; go++) {
      const settle = till.hold("watch", model, pieceCost(target, length));
      began = performance.now();
      let said: Reply;
      try {
        said = (await (await send(`${site()}/v1beta/interactions`, { method: "POST", headers: { "content-type": "application/json", "api-revision": "2026-05-20" }, body: JSON.stringify({
          model, store: false, generation_config: { thinking_level: "medium", max_output_tokens: ANSWER }, response_format: { type: "text", mime_type: "application/json", schema: SCHEMA },
          input: [{ type: "video", uri: up.uri, mime_type: "video/mp4", resolution: detail(), processing: { type: "static", fps: fps(), content_layers: ["frames"] } }, { type: "text", text: asked }],
        }) }, { onRetry, once: true })).json()) as Reply;
      } catch (e) {
        // Nobody knows whether an answer that never arrived was billed, so its money stays set aside.
        settle(e instanceof Refused ? null : "keep");
        throw e;
      } finally { call.wait += (performance.now() - began) / 1000; }
      const u = said.usage;
      settle(u ? [{ model, input: (u.total_input_tokens ?? 0) + (u.total_tool_use_tokens ?? 0), output: (u.total_output_tokens ?? 0) + (u.total_thought_tokens ?? 0) }] : "keep");
      try {
        if (said.status !== "completed") throw new Error(`it ended as ${said.status}`);
        const { makes } = JSON.parse((said.steps ?? []).filter((s) => s.type === "model_output").flatMap((s) => s.content ?? []).map((c) => (c.type === "text" ? c.text ?? "" : "")).join("")) as { makes: { time: string; team: string; kind: string; confidence: number; note: string }[] };
        return makes.map((m) => ({ ...m, at: secondsOf(m.time) })).filter((m) => m.at >= 0 && m.at <= length + 1).map((m): Shot => ({ t: +(start + Math.min(m.at, length)).toFixed(2), ours: m.team !== "theirs", kind: m.kind, result: "made",
          confidence: Math.min(1, Math.max(0, Number(m.confidence) || 0)), jersey: "", note: String(m.note ?? "").slice(0, 200) }));
      } catch (e) { if (go) throw new Error(`Gemini's answer couldn't be used: ${(e as Error).message}`); }
    }
  } finally {
    const { name } = up ?? {};
    if (name) await send(about(name), { method: "DELETE" }).catch((e) => console.warn("[gemini] a piece of film couldn't be deleted. Google deletes it after 48 hours.", (e as Error).message));
    await fsp.rm(clip, { force: true });
    onCall?.(call);
  }
});

/** Neighbouring pieces both show the film where they overlap. Two free throws are never this close together. */
export function mergeMakes(list: Shot[], apart = 2.5): Shot[] {
  const out: Shot[] = [];
  for (const s of [...list].sort((a, b) => b.confidence - a.confidence)) if (!out.some((o) => Math.abs(o.t - s.t) <= apart)) out.push(s);
  return out.sort((a, b) => a.t - b.t);
}
