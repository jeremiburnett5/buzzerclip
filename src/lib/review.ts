import "server-only";
import { all, db, newId, one, run } from "./db";
import { playType, type Candidate, type Game, type Tag } from "./types";

export const candidates = (gameId: string) => all<Candidate>("SELECT * FROM ai_candidates WHERE game_id=? AND status IN ('checked','unchecked') ORDER BY t", gameId);

/** Reads a spotlight from a request: a moment inside the clip and a point in the picture. Null takes it off, undefined means it makes no sense. */
export function readSpot(v: unknown, start: number, end: number) {
  if (v === null) return { t: null, x: null, y: null };
  const { t, x, y } = (v ?? {}) as Record<string, unknown>, ok = (n: unknown, lo: number, hi: number): n is number => typeof n === "number" && n >= lo && n <= hi;
  return ok(t, start, end) && ok(x, 0, 1) && ok(y, 0, 1) ? { t, x, y } : undefined;
}

/** The clip a found play turns into. */
export function clipOf(c: Pick<Candidate, "t" | "type">, duration: number) {
  const k = playType(c.type);
  return { start: Math.max(0, c.t - k.pre), end: Math.min(duration, c.t + k.post) };
}

/** Turns kept plays into tags. Safe to run again: each play makes one tag, and only tags made here are changed or taken away. */
export function build(g: Game) {
  let added = 0;
  db().transaction(() => {
    for (const c of candidates(g.id)) {
      const tag = c.tag_id ? one<Tag>("SELECT * FROM tags WHERE id=?", c.tag_id) : undefined, ours = tag?.source === "ai";
      if (c.review !== "keep") {
        if (tag && ours) run("DELETE FROM tags WHERE id=?", tag.id);
        if (c.built) run("UPDATE ai_candidates SET built=0, tag_id=NULL WHERE id=?", c.id);
        continue;
      }
      const spot = c.spot_by ? [c.loc_t, c.loc_x, c.loc_y, c.spot_by] : [null, null, null, ""];
      if (c.built) {
        // A tag deleted by hand in the Film Room stays deleted.
        if (tag && ours) run("UPDATE tags SET player_id=?, type=?, spot_t=?, spot_x=?, spot_y=?, spot_by=? WHERE id=?", c.player_id, c.type, ...spot, tag.id);
        continue;
      }
      // Someone may have tagged this play by hand already.
      const near = one<Tag>("SELECT * FROM tags WHERE game_id=? AND type=? AND abs(t-?)<3 AND (player_id IS ? OR player_id IS NULL) AND id NOT IN (SELECT tag_id FROM ai_candidates WHERE tag_id IS NOT NULL)", g.id, c.type, c.t, c.player_id);
      const id = near?.id ?? newId(), { start, end } = clipOf(c, g.duration);
      if (!near) {
        run("INSERT INTO tags (id,game_id,player_id,type,t,start,end,note,source,spot_t,spot_x,spot_y,spot_by) VALUES (?,?,?,?,?,?,?,?,'ai',?,?,?,?)", id, g.id, c.player_id, c.type, c.t, start, end, c.note, ...spot);
        added++;
      }
      run("UPDATE ai_candidates SET built=1, tag_id=? WHERE id=?", id, c.id);
    }
  })();
  return added;
}
