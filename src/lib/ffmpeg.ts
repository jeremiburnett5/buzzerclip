import "server-only";
import { spawn } from "node:child_process";
import os from "node:os";

export const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
export const FFPROBE = process.env.FFPROBE_PATH || "ffprobe";
export const YTDLP = process.env.YTDLP_PATH || "yt-dlp";

/** How far work gives way to everything else on the computer: `true` to anything at all, "first" to people using the site but not to other background work. */
type Low = boolean | "first";

/** Runs a program without a shell, so user text can never be read as a command. */
export function exec(cmd: string, args: string[], opts: { cwd?: string; low?: Low; onOut?: (s: string) => void } = {}) {
  return new Promise<string>((resolve, reject) => {
    const p = spawn(cmd, args, { cwd: opts.cwd, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    if (opts.low && p.pid) try { os.setPriority(p.pid, opts.low === "first" ? os.constants.priority.PRIORITY_BELOW_NORMAL : os.constants.priority.PRIORITY_LOW); } catch { /* it already ended, or this system doesn't allow it */ }
    let out = "", err = "";
    p.stdout.on("data", (d) => { const s = String(d); if (opts.onOut) opts.onOut(s); else out += s; });
    p.stderr.on("data", (d) => { err = (err + d).slice(-4000); });
    p.on("error", (e: NodeJS.ErrnoException) =>
      reject(new Error(e.code === "ENOENT" ? `${cmd} is not installed or not on your PATH.` : e.message)));
    p.on("close", (code) => code === 0 ? resolve(out)
      : reject(new Error(err.trim().split("\n").slice(-3).join(" ").slice(0, 500) || `${cmd} exited with ${code}`)));
  });
}

export async function hasTool(cmd: string, flag: string) {
  try { await exec(cmd, [flag]); return true; } catch { return false; }
}

export function ffmpeg(args: string[], opts: { cwd?: string; low?: Low; duration?: number; onProgress?: (f: number) => void } = {}) {
  return exec(FFMPEG, ["-hide_banner", "-loglevel", "error", "-nostdin", "-y", "-progress", "pipe:1", ...args], {
    cwd: opts.cwd, low: opts.low,
    onOut: (s) => {
      const m = [...s.matchAll(/out_time_us=(\d+)/g)].pop();
      if (m && opts.duration) opts.onProgress?.(Math.min(1, Number(m[1]) / 1e6 / opts.duration));
    },
  });
}

export type Probe = {
  duration: number; width: number; height: number; hasAudio: boolean;
  vcodec: string; acodec: string; pixFmt: string; format: string;
};

export async function probe(file: string): Promise<Probe> {
  const j = JSON.parse(await exec(FFPROBE, [
    "-v", "error", "-protocol_whitelist", "file,crypto,data", "-show_format", "-show_streams", "-of", "json", file,
  ]));
  type S = Record<string, unknown> & { codec_type: string; disposition?: { attached_pic?: number }; side_data_list?: { rotation?: number }[] };
  const v = (j.streams as S[]).find((s) => s.codec_type === "video" && !s.disposition?.attached_pic);
  const a = (j.streams as S[]).find((s) => s.codec_type === "audio");
  if (!v) throw new Error("That file has no video in it.");
  const turned = Math.abs(v.side_data_list?.find((x) => x.rotation)?.rotation ?? 0) % 180 === 90;
  const [w, h] = [Number(v.width), Number(v.height)];
  return {
    duration: Number(j.format.duration) || Number(v.duration) || 0,
    width: turned ? h : w, height: turned ? w : h, hasAudio: !!a,
    vcodec: String(v.codec_name), acodec: a ? String(a.codec_name) : "",
    pixFmt: String(v.pix_fmt), format: String(j.format.format_name),
  };
}

// One heavy job at a time keeps the computer usable during a game.
const g = globalThis as unknown as { __bcq?: Promise<unknown>; __tapdAi?: Promise<unknown> };
export function enqueue(job: () => Promise<void>) {
  g.__bcq = (g.__bcq ?? Promise.resolve()).then(job).catch((e) => console.error("[job]", e));
}
/** A line of its own for finding plays, which mostly waits on the AI. In the other one it would hold up every reel. */
export function enqueueAi(job: () => Promise<void>) {
  g.__tapdAi = (g.__tapdAi ?? Promise.resolve()).then(job).catch((e) => console.error("[autoclip]", e));
}
