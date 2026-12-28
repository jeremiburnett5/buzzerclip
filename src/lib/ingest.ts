import "server-only";
import fs from "node:fs";
import dns from "node:dns/promises";
import fsp from "node:fs/promises";
import { BlockList, isIP } from "node:net";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { all, dirs, one, run } from "./db";
import { env } from "./env";
import { enqueue, exec, ffmpeg, hasTool, probe, YTDLP } from "./ffmpeg";
import { playType, type Game, type Tag } from "./types";

const VIDEO_EXT = /\.(mp4|m4v|mov|mkv|webm|avi|mts|m2ts|ts)$/i;
const step = (id: string, s: string) => run("UPDATE games SET step=? WHERE id=?", s, id);
const X264 = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p"];

function job(gameId: string, work: () => Promise<void>) {
  run("UPDATE games SET status='processing', step='Waiting to start', error=NULL WHERE id=?", gameId);
  enqueue(async () => {
    try {
      await work();
    } catch (e) {
      run("UPDATE games SET status='failed', step='', error=? WHERE id=?", (e as Error).message, gameId);
    }
  });
}

/** Makes any input playable and seekable in a browser, then marks the game ready. */
async function finalize(gameId: string, src: string) {
  step(gameId, "Checking video");
  const p = await probe(src);
  const out = path.join(dirs.games, `${gameId}.mp4`);
  const partial = path.join(dirs.games, `${gameId}.partial.mp4`);
  const playable = p.vcodec === "h264" && p.pixFmt === "yuv420p" && (!p.hasAudio || p.acodec === "aac")
    && /mp4|mov|matroska/.test(p.format);
  const map = ["-map", "0:v:0", "-map", "0:a:0?", "-sn", "-dn"];
  if (playable) {
    step(gameId, "Preparing video");
    await ffmpeg(["-i", src, ...map, "-c", "copy", "-movflags", "+faststart", partial]);
  } else {
    await ffmpeg(["-i", src, ...map, "-vf", "scale='min(1920,iw)':-2", ...X264, "-g", "60",
      "-c:a", "aac", "-b:a", "160k", "-ac", "2", "-movflags", "+faststart", partial],
      { duration: p.duration, onProgress: (f) => step(gameId, `Converting video ${Math.round(f * 100)}%`) });
  }
  await fsp.rename(partial, out);
  const q = await probe(out);
  await ffmpeg(["-ss", String(Math.min(q.duration / 2, 60)), "-i", out, "-frames:v", "1", "-update", "1",
    "-vf", "scale=640:-2", path.join(dirs.games, `${gameId}.jpg`)]);
  run(`UPDATE games SET status='ready', step='', error=NULL, file=?, duration=?, width=?, height=?, has_audio=? WHERE id=?`,
    path.basename(out), q.duration, q.width, q.height, q.hasAudio ? 1 : 0, gameId);
}

/** The biggest film one upload or link may bring in, in megabytes. */
export const maxMb = () => { const n = Number(process.env.MAX_UPLOAD_MB); return n > 0 ? n : 2048; };
export class TooBig extends Error {
  constructor() { const mb = maxMb(); super(`That video is over the ${mb >= 1024 ? `${+(mb / 1024).toFixed(1)} GB` : `${mb} MB`} limit. Export a smaller file, or upload it in halves.`); }
}
/** Saves a stream to disk, stopping once it passes the limit. The caller deletes what was written. */
function save(body: ReadableStream<Uint8Array>, file: string) {
  let n = 0;
  const max = maxMb() * 2 ** 20;
  const count = new Transform({ transform(chunk, _enc, next) { n += chunk.length; if (n > max) next(new TooBig()); else next(null, chunk); } });
  return pipeline(Readable.fromWeb(body as Parameters<typeof Readable.fromWeb>[0]), count, fs.createWriteStream(file));
}

const tmpFor = (id: string) => path.join(dirs.tmp, `game-${id}`);

export async function saveUpload(gameId: string, body: ReadableStream<Uint8Array>) {
  const tmp = tmpFor(gameId);
  try {
    await save(body, tmp);
  } catch (e) {
    await fsp.rm(tmp, { force: true });
    throw e;
  }
  job(gameId, async () => {
    try { await finalize(gameId, tmp); } finally { await fsp.rm(tmp, { force: true }); }
  });
}

// Anyone with an account can paste a link, so on a live site it can't reach this computer's files or its private network.
const homely = () => process.env.NODE_ENV !== "production" || !!env("LOCAL_FILES");
const PRIVATE = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.168.0.0", 16], ["224.0.0.0", 3]] as const) PRIVATE.addSubnet(net, bits);
for (const [net, bits] of [["::", 127], ["fc00::", 7], ["fe80::", 10], ["::ffff:0:0", 96]] as const) PRIVATE.addSubnet(net, bits, "ipv6");
async function publicOnly(url: URL) {
  if (homely()) return;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const found = isIP(host) ? [host] : (await dns.lookup(host, { all: true }).catch(() => [])).map((a) => a.address);
  if (!/^https?:$/.test(url.protocol) || !found.length || found.some((a) => PRIVATE.check(a, isIP(a) === 6 ? "ipv6" : "ipv4"))) throw new Error("That link can't be reached.");
}
/** Follows redirects one at a time, checking each address. */
async function download(url: URL, hops = 5): Promise<Response> {
  await publicOnly(url);
  const res = await fetch(url, { redirect: "manual" }), to = res.headers.get("location");
  return res.status >= 300 && res.status < 400 && to && hops ? download(new URL(to, url), hops - 1) : res;
}

export function importFrom(gameId: string, input: string) {
  job(gameId, async () => {
    if (!/^https?:\/\//i.test(input)) {
      if (!homely()) throw new Error("Paste a web link that starts with https://");
      const file = path.resolve(/* turbopackIgnore: true */ input.replace(/^file:\/\/\/?/i, "").replace(/^"|"$/g, ""));
      if (!VIDEO_EXT.test(file)) throw new Error("Paste a web link or the full path to a video file.");
      if (!fs.existsSync(file)) throw new Error(`No file found at ${file}`);
      return finalize(gameId, file);
    }
    const url = new URL(input);
    const tmp = tmpFor(gameId);
    try {
      if (VIDEO_EXT.test(url.pathname)) {
        step(gameId, "Downloading");
        const res = await download(url);
        if (!res.ok || !res.body) throw new Error(`The link answered with ${res.status}.`);
        if (Number(res.headers.get("content-length")) > maxMb() * 2 ** 20) { await res.body.cancel(); throw new TooBig(); }
        await save(res.body, tmp);
        return await finalize(gameId, tmp);
      }
      if (!(await hasTool(YTDLP, "--version")))
        throw new Error("YouTube links aren't available here yet. Download the video and upload it instead.");
      await publicOnly(url);
      step(gameId, "Downloading the video");
      await exec(YTDLP, ["--no-playlist", "--newline", "--force-overwrites", "--max-filesize", `${maxMb()}M`,
        "-f", "bv*[height<=1080][vcodec^=avc1]+ba[ext=m4a]/b[ext=mp4]/bv*[height<=1080]+ba/b",
        "--merge-output-format", "mp4", "-o", `${tmp}.%(ext)s`, "--", url.href], {
        onOut: (s) => { const m = s.match(/([\d.]+)%/); if (m) step(gameId, `Downloading ${Math.round(Number(m[1]))}%`); },
      });
      const got = (await fsp.readdir(dirs.tmp)).find((f) => f.startsWith(`game-${gameId}.`) && VIDEO_EXT.test(f));
      if (!got) throw new Error("That link didn't give us a video, or it was too big.");
      await finalize(gameId, path.join(dirs.tmp, got));
    } finally {
      for (const f of await fsp.readdir(dirs.tmp))
        if (f.startsWith(`game-${gameId}`)) await fsp.rm(path.join(dirs.tmp, f), { force: true });
    }
  });
}

/** Joins live chunks and moves each live tag from wall-clock time onto the joined video. */
export function finishLive(gameId: string) {
  const segs = all<{ idx: number; started: number; file: string }>(
    "SELECT * FROM segments WHERE game_id=? ORDER BY started", gameId);
  if (!segs.length) throw new Error("No video was recorded.");
  job(gameId, async () => {
    const dir = path.join(dirs.live, gameId);
    const sizes = await Promise.all(segs.map((s) => probe(path.join(dir, s.file)).catch(() => null)));
    const good = segs.map((s, i) => ({ ...s, p: sizes[i] })).filter((s) => s.p);
    if (!good.length) throw new Error("None of the recorded chunks could be read.");
    const { width, height } = good[0].p!;
    const [W, H] = width >= height ? [1280, 720] : [720, 1280];
    const map: { started: number; offset: number; dur: number }[] = [];
    let offset = 0;
    for (const [i, s] of good.entries()) {
      step(gameId, `Joining chunk ${i + 1} of ${good.length}`);
      const out = path.join(dir, `n${i}.mov`);
      const pic = path.join(dir, `v${i}.mp4`);
      await ffmpeg(["-i", path.join(dir, s.file), "-map", "0:v:0", "-an",
        "-vf", `scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:-1:-1,setsar=1,fps=30:start_time=0`, ...X264, "-g", "60", pic]);
      // Browser recordings carry no duration, so measure the converted picture and fit the sound to it.
      const dur = (await probe(pic)).duration;
      await ffmpeg(["-i", pic, ...(s.p!.hasAudio ? ["-i", path.join(dir, s.file)] : ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]),
        "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-af", "aresample=async=1:first_pts=0,apad", "-t", dur.toFixed(3),
        "-c:a", "pcm_s16le", "-ar", "48000", "-ac", "2", out]);
      map.push({ started: s.started, offset, dur });
      offset += dur;
    }
    await fsp.writeFile(path.join(dir, "list.txt"), good.map((_, i) => `file 'n${i}.mov'`).join("\n"));
    await ffmpeg(["-f", "concat", "-safe", "0", "-i", "list.txt", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "joined.mp4"], { cwd: dir });
    await finalize(gameId, path.join(dir, "joined.mp4"));
    const total = one<Game>("SELECT * FROM games WHERE id=?", gameId)!.duration;
    for (const tag of all<Tag>("SELECT * FROM tags WHERE game_id=? AND source='live'", gameId)) {
      const s = map.findLast((m) => m.started <= tag.t) ?? map[0];
      const t = s.offset + Math.min(Math.max(0, tag.t - s.started), s.dur);
      const k = playType(tag.type);
      run("UPDATE tags SET t=?, start=?, end=? WHERE id=?", t, Math.max(0, t - k.pre), Math.min(total, t + k.post), tag.id);
    }
    run("DELETE FROM segments WHERE game_id=?", gameId);
    await fsp.rm(dir, { recursive: true, force: true });
  });
}
