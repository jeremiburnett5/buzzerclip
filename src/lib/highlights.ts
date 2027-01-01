import "server-only";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { dirs, newId, one, run } from "./db";
import type { Game } from "./types";

const note = (gameId: string, message: string) => run("UPDATE games SET error=? WHERE id=?", message, gameId);

/** Puts a finished highlight the athlete already had onto their reel and recruiting page. Clipping is skipped. The newest one leads. */
export async function placeHighlight(gameId: string) {
  const g = one<Game & { highlight_player_id: string | null }>("SELECT * FROM games WHERE id=?", gameId);
  if (!g || g.clip_mode !== "highlight") return;
  if (g.status !== "ready" || !g.file) return note(gameId, "This highlight wasn't added to the recruiting page because the video isn't ready.");
  if (!g.highlight_player_id) return note(gameId, "This highlight wasn't added to the recruiting page because no athlete was chosen.");
  if (one("SELECT id FROM reels WHERE game_id=? AND kind='coach' AND status='ready'", gameId)) return;
  const id = newId(), src = path.join(dirs.games, g.file), dest = path.join(dirs.reels, `${id}.mp4`);
  try {
    await fsp.copyFile(src, dest);
    const poster = path.join(dirs.games, `${gameId}.jpg`);
    if (fs.existsSync(poster)) await fsp.copyFile(poster, path.join(dirs.reels, `${id}.jpg`));
  } catch (e) {
    await fsp.rm(dest, { force: true }).catch(() => {});
    return note(gameId, `This highlight wasn't added to the recruiting page. ${(e as Error).message}`);
  }
  run("INSERT INTO reels (id,player_id,kind,status,progress,file,duration,clip_count,game_id) VALUES (?,?,?,'ready',1,?,?,1,?)", id, g.highlight_player_id, "coach", `${id}.mp4`, g.duration, gameId);
  run("INSERT INTO reel_clips (reel_id,idx,type,title,t,at) VALUES (?,?,?,?,?,?)", id, 0, "big", g.title, 0, 0);
  run("UPDATE games SET error=NULL WHERE id=?", gameId);
}
