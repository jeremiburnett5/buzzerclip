import "server-only";
import { randomBytes } from "node:crypto";
import { one, run } from "./db";
import type { Game } from "./types";

/** The game a view-only link opens, or nothing once the link has been reset or turned off. */
export const sharedGame = (token: string) => one<Game>("SELECT g.* FROM games g JOIN shares s ON s.game_id=g.id WHERE s.token=? AND g.status='ready'", token);

/** A game's link. Asking again gives the same one, unless `fresh`, which stops the old one working. */
export function shareGame(id: string, fresh: boolean) {
  const old = one<{ token: string }>("SELECT token FROM shares WHERE game_id=?", id)?.token;
  if (old && !fresh) return old;
  const token = randomBytes(24).toString("base64url");
  run("INSERT INTO shares (game_id,token) VALUES (?,?) ON CONFLICT(game_id) DO UPDATE SET token=excluded.token, created_at=datetime('now')", id, token);
  return token;
}
