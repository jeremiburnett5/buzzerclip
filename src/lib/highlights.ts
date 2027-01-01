import "server-only";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { dirs, newId, one, run } from "./db";
import type { Game } from "./types";

/** Puts a finished highlight the athlete already had onto their reel and recruiting page. Clipping is skipped. */
export async function placeHighlight(gameId: string) {
  const g = one<Game>("SELECT * FROM games WHERE id=?", gameId);
  if (!g || g.clip_mode !== "highlight" || g.status !== "ready" || !g.file || !g.highlight_player_id) return;
  if (one("SELECT id FROM reels WHERE player_id=? AND kind='coach' AND status='ready'", g.highlight_player_id)) return;
  const id = newId(), src = path.join(dirs.games, g.file), dest = path.join(dirs.reels, `${id}.mp4`);
  await fsp.copyFile(src, dest);
  const poster = path.join(dirs.games, `${gameId}.jpg`);
  if (fs.existsSync(poster)) await fsp.copyFile(poster, path.join(dirs.reels, `${id}.jpg`));
  run("INSERT INTO reels (id,player_id,kind,status,progress,file,duration,clip_count) VALUES (?,?,?,'ready',1,?,?,1)", id, g.highlight_player_id, "coach", `${id}.mp4`, g.duration);
  run("INSERT INTO reel_clips (reel_id,idx,type,title,t,at) VALUES (?,?,?,?,?,?)", id, 0, "big", g.title, 0, 0);
}
