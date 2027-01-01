import "server-only";
import { all, newId, one, run } from "./db";
import { str } from "./http";
import { jerseyOf } from "./plays";
import { isSpeed } from "./speed";
import type { Game, Opponent } from "./types";

type Aim = Pick<Game, "clip_mode" | "target_jersey" | "target_color" | "opponent_id" | "clip_speed"> & { highlight_player_id?: string | null };

/** Reads who to look for in a game, or says what's wrong. Everything but an opponent's name and color is optional. */
export function readTarget(b: Record<string, unknown>, owner: string): Aim | string {
  const mode = str(b.clip_mode), color = str(b.target_color, 24), none: Aim = { clip_mode: "", target_jersey: "", target_color: color, opponent_id: null, clip_speed: isSpeed(b.clip_speed) ? b.clip_speed : "" };
  if (mode === "highlight") {
    const player = str(b.player_id, 40);
    if (!player || !one("SELECT p.id FROM players p JOIN teams t ON t.id=p.team_id WHERE p.id=? AND t.userId=?", player, owner)) return "Pick the player this highlight belongs to.";
    return { ...none, clip_mode: "highlight", highlight_player_id: player, clip_speed: "" };
  }
  if (mode === "player") return { ...none, clip_mode: mode, target_jersey: jerseyOf(b.target_jersey) };
  if (mode === "team") return { ...none, clip_mode: mode };
  if (mode !== "scout") return mode ? "Unknown choice." : { ...none, target_color: "" };
  const id = str(b.opponent_id), name = str(b.opponent_name, 60);
  let o = id ? one<Opponent>("SELECT * FROM opponents WHERE id=? AND userId=?", id, owner) : undefined;
  if (id && !o) return "That opponent isn't on your list any more. Reload the page.";
  if (!o && !name) return "Pick the opponent, or type a name for a new one.";
  if (!color) return "Pick the opponent's jersey color.";
  o ??= addOpponent(owner, name, color);
  return { ...none, clip_mode: mode, opponent_id: o.id };
}

/** Finds an opponent by name, or adds one. */
export function addOpponent(owner: string, name: string, color: string): Opponent {
  const had = one<Opponent>("SELECT * FROM opponents WHERE userId=? AND lower(name)=lower(?)", owner, name);
  if (had) return had;
  const id = newId();
  run("INSERT INTO opponents (id,userId,name,color) VALUES (?,?,?,?)", id, owner, name, color);
  return one<Opponent>("SELECT * FROM opponents WHERE id=?", id)!;
}
export const opponentsOf = (owner: string) => all<Opponent>("SELECT * FROM opponents WHERE userId=? ORDER BY name COLLATE NOCASE", owner).map(({ id, name, color }) => ({ id, name, color }));
