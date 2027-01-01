import "server-only";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { resumeExports } from "./albums";
import { resumeClips } from "./autoclip";
import { all, dirs, run } from "./db";
import { demo } from "./env";
import { resumeGame } from "./ingest";
import { resumeReel } from "./reels";

const TRIES = 3, DAY = 864e5;
const GONE = "The server restarted, and the video it was working from is gone.", STUCK = "This kept stopping partway through. Try a different export of the video.";

/** Runs once when the server starts. Jobs live in memory, so anything still "running" belongs to a server that stopped: start it again. */
export async function recover() {
  if (demo()) return;
  const games = all<{ id: string; tries: number; link: string | null }>("SELECT g.id, coalesce(j.tries,0) tries, j.link FROM games g LEFT JOIN game_jobs j ON j.game_id=g.id WHERE g.status='processing' ORDER BY g.created_at, g.rowid");
  const reels = all<{ id: string; tries: number }>("SELECT r.id, coalesce(j.tries,0) tries FROM reels r LEFT JOIN reel_jobs j ON j.reel_id=r.id WHERE r.status IN ('queued','rendering') ORDER BY r.created_at, r.rowid");
  await tidy(new Set([...games.filter((g) => !g.link).map((g) => `game-${g.id}`), ...reels.map((r) => `song-${r.id}.m4a`)]));
  // Something that brings the server down every time must not do so forever.
  for (const [rows, table, jobs, key, resume] of [[games, "games", "game_jobs", "game_id", resumeGame], [reels, "reels", "reel_jobs", "reel_id", resumeReel]] as const) for (const { id, tries } of rows) {
    run(`UPDATE ${jobs} SET tries=tries+1 WHERE ${key}=?`, id);
    let why = "";
    try { why = tries >= TRIES ? STUCK : resume(id) ? "" : GONE; } catch (e) { why = (e as Error).message; }
    if (why) { run(`UPDATE ${table} SET status='failed', error=? WHERE id=?`, why, id); run(`DELETE FROM ${jobs} WHERE ${key}=?`, id); }
  }
  resumeExports(TRIES);
  resumeClips(TRIES);
  watchFollowups();
}

const FOLLOW_EVERY = Number(process.env.TAPD_FOLLOWUP_EVERY_MS) > 0 ? Number(process.env.TAPD_FOLLOWUP_EVERY_MS) : 15 * 60 * 1000;
let watching = false;

/** Catch up on start, then check again while the server stays up. A second call does not start another timer. */
function watchFollowups() {
  const tick = () => { void import("./send").then((m) => m.runFollowups()).catch((e) => console.warn("[outreach]", (e as Error).message)); };
  tick();
  if (watching) return;
  watching = true;
  setInterval(tick, FOLLOW_EVERY).unref();
}

/** Clears half-made files. Uploads that stopped partway stay for two days, so they can still be finished. */
async function tidy(keep: Set<string>) {
  const drop = (file: string) => fsp.rm(file, { recursive: true, force: true }).catch(() => {});
  for (const f of await fsp.readdir(dirs.tmp)) {
    if (!/^(game|reel|song|ai|album)-/.test(f) || keep.has(f)) continue;
    const file = path.join(dirs.tmp, f), at = fs.statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0;
    if (!f.endsWith(".part") || Date.now() - at > 2 * DAY) await drop(file);
  }
  for (const f of await fsp.readdir(dirs.games)) if (f.endsWith(".partial.mp4")) await drop(path.join(dirs.games, f));
}
