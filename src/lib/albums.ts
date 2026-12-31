import "server-only";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { all, db, dirs, newId, one, removeMedia, run } from "./db";
import { enqueue, ffmpeg, probe } from "./ffmpeg";
import { AUTO } from "./scouting";
import { SCOUT_LABELS, type ScoutLabel } from "./sports";
import type { Album, AlbumExport, Opponent, ScoutClip, Tag } from "./types";

/** A clip with what's needed to play it straight from its game's film. */
export type AlbumClip = ScoutClip & { title: string; date: string; length: number };
type Raw = Omit<AlbumClip, "labels"> & { labels: string };

const CLIP = `SELECT c.id, c.opponent_id, c.game_id, c.t, c.start, c.end, c.labels, c.shot, c.turnover, c.result, c.jersey, c.confidence, c.note, c.private_note, c.starred, c.unsure, c.source, c.tag_id,
  g.title, coalesce(nullif(g.game_date,''), g.created_at) date, g.duration length FROM scout_clips c JOIN games g ON g.id=c.game_id JOIN opponents o ON o.id=c.opponent_id`;
const tidy = (c: Raw): AlbumClip => ({ ...c, labels: JSON.parse(c.labels) });
export const clipById = (id: string) => { const c = one<Raw>(`${CLIP} WHERE c.id=?`, id); return c && tidy(c); };

/** Everything an opponent's page shows. Clips saved from other opponents come along only if one of these albums holds them. */
export function scoutBook(o: Opponent) {
  const clips = all<Raw>(`${CLIP} WHERE c.hidden=0 AND g.status='ready' AND o.userId=? AND (c.opponent_id=? OR c.id IN (SELECT x.clip_id FROM album_clips x JOIN albums a ON a.id=x.album_id WHERE a.opponent_id=?))
    ORDER BY date, g.rowid, c.t`, o.userId, o.id, o.id).map(tidy);
  const here = new Set(clips.map((c) => c.id)), rows = all<{ album_id: string; clip_id: string }>("SELECT x.album_id, x.clip_id FROM album_clips x JOIN albums a ON a.id=x.album_id WHERE a.opponent_id=? ORDER BY x.idx, x.rowid", o.id);
  return {
    clips,
    albums: all<{ id: string; name: string }>("SELECT id, name FROM albums WHERE opponent_id=? ORDER BY created_at, rowid", o.id).map((a): Album => ({ ...a, clips: rows.filter((r) => r.album_id === a.id && here.has(r.clip_id)).map((r) => r.clip_id) })),
    names: Object.fromEntries(all<{ jersey: string; name: string }>("SELECT jersey, name FROM opponent_players WHERE opponent_id=?", o.id).map((p) => [p.jersey, p.name])),
    games: all<{ id: string; title: string; status: string; ai_status: string; ai_message: string }>("SELECT id, title, status, ai_status, ai_message FROM games WHERE opponent_id=? AND clip_mode='scout' ORDER BY coalesce(nullif(game_date,''), created_at), rowid", o.id),
    exports: all<AlbumExport>("SELECT id, title, status, progress, error, duration, clip_count FROM album_exports WHERE opponent_id=? ORDER BY created_at DESC, rowid DESC", o.id),
  };
}
export type ScoutBook = ReturnType<typeof scoutBook>;

/** Every album a coach can add to, as the address to send a play to. The opponent in `first` is listed first. */
export const albumChoices = (userId: string, first?: string | null) => all<Opponent>("SELECT * FROM opponents WHERE userId=? ORDER BY (id IS ?) DESC, name COLLATE NOCASE", userId, first ?? null).flatMap((o) => [
  ...all<{ id: string; name: string }>("SELECT id, name FROM albums WHERE opponent_id=? ORDER BY created_at, rowid", o.id).map((a) => ({ url: `/api/albums/${a.id}/clips`, name: a.name, opponent: o.name, id: o.id })),
  ...AUTO.filter((a) => a.label).map((a) => ({ url: `/api/opponents/${o.id}/clips?label=${a.label}`, name: a.name as string, opponent: o.name, id: o.id }))]);

export const isLabel = (v: unknown): v is ScoutLabel => SCOUT_LABELS.some((l) => l.id === v);

/** The scouting clip for a play tagged by hand, made the first time it's needed. The tag itself never changes. */
export function clipFromTag(opponentId: string, tagId: string, label?: ScoutLabel) {
  const t = one<Tag>("SELECT * FROM tags WHERE id=?", tagId)!, had = one<{ id: string; labels: string; hidden: number }>("SELECT id, labels, hidden FROM scout_clips WHERE opponent_id=? AND tag_id=?", opponentId, tagId);
  if (had) {
    // Someone who removed it before starts over with only what they ask for now.
    const labels = new Set<ScoutLabel>(had.hidden ? [] : JSON.parse(had.labels));
    if (label) labels.add(label);
    run("UPDATE scout_clips SET hidden=0, labels=? WHERE id=?", JSON.stringify([...labels]), had.id);
    return had.id;
  }
  const id = newId(), basket = label === "scoring" || label === "allowed";
  run("INSERT INTO scout_clips (id,opponent_id,game_id,t,start,end,labels,shot,turnover,result,private_note,edited,source,tag_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,1,'manual',?)", id, opponentId, t.game_id, t.t, t.start, t.end,
    JSON.stringify(label ? [label] : []), basket ? (t.type === "three" ? "three" : "unknown") : "", label === "turnover" ? "unknown" : "", label === "fastbreak" ? "unknown" : "", t.note, t.id);
  return id;
}

export const addToAlbum = (albumId: string, clipId: string) =>
  run("INSERT OR IGNORE INTO album_clips (album_id,clip_id,idx) SELECT ?,?,coalesce(max(idx),0)+1 FROM album_clips WHERE album_id=?", albumId, clipId, albumId);

const LONGEST = 3600, MOST = 400;
type Cut = { game: string; file: string; start: number; end: number; has_audio: number; gh: number };

/** Queues one plain video of these clips, in this order. */
export function exportAlbum(o: Opponent, title: string, ids: string[]) {
  const want = [...new Set(ids)];
  if (!want.length) throw new Error("There are no clips to export.");
  if (want.length > MOST) throw new Error(`One video can hold up to ${MOST} clips. Pick one game or a smaller album.`);
  const cuts = want.map((id) => one<Cut>(`SELECT g.id game, g.file, g.has_audio, g.height gh, c.start, c.end FROM scout_clips c JOIN games g ON g.id=c.game_id JOIN opponents o ON o.id=c.opponent_id
    WHERE c.id=? AND c.hidden=0 AND o.userId=? AND g.status='ready' AND g.file IS NOT NULL`, id, o.userId));
  if (!cuts.every((c) => !!c)) throw new Error("One of these clips isn't here any more. Reload the page and try again.");
  if (cuts.reduce((n, c) => n + c.end - c.start, 0) > LONGEST) throw new Error("A video can be up to an hour long. Pick one game or a smaller album.");
  const id = newId();
  run("INSERT INTO album_exports (id,opponent_id,title,clip_count,spec) VALUES (?,?,?,?,?)", id, o.id, title, cuts.length, JSON.stringify(cuts));
  enqueue(() => render(id, cuts));
  return id;
}

/** Starts unfinished exports again after a restart. */
export function resumeExports(most: number) {
  for (const x of all<{ id: string; spec: string | null; tries: number }>("SELECT id, spec, tries FROM album_exports WHERE status IN ('queued','rendering') ORDER BY created_at, rowid")) {
    if (!x.spec || x.tries >= most) { run("UPDATE album_exports SET status='failed', spec=NULL, error=? WHERE id=?", "This kept stopping partway through. Try a smaller album.", x.id); continue; }
    run("UPDATE album_exports SET status='queued', progress=0, tries=tries+1 WHERE id=?", x.id);
    const cuts = JSON.parse(x.spec) as Cut[];
    enqueue(() => render(x.id, cuts));
  }
}

/** Plain cuts one after another: the whole picture, the game's own sound, and nothing drawn on top. */
async function render(id: string, cuts: Cut[]) {
  // Deleted while it waited.
  if (!one("SELECT id FROM album_exports WHERE id=?", id)) return;
  const dir = path.join(dirs.tmp, `album-${id}-${newId()}`);
  try {
    run("UPDATE album_exports SET status='rendering' WHERE id=?", id);
    await fsp.mkdir(dir, { recursive: true });
    const [W, H] = cuts.some((c) => c.gh >= 1000) ? [1920, 1080] : [1280, 720], made: boolean[] = [];
    let done = 0, next = 0;
    const cut = async (c: Cut, i: number) => {
      const film = path.join(dirs.games, c.file), len = (Math.max(15, Math.round((c.end - c.start) * 30)) / 30).toFixed(3);
      // Same settings for every part, so parts from different films join without being encoded again.
      if (fs.existsSync(film)) try {
        await ffmpeg(["-ss", c.start.toFixed(3), "-t", len, "-i", film, ...(c.has_audio ? [] : ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]), "-filter_complex",
          `[0:v:0]fps=30,scale=${W}:${H}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=${W}:${H}:-1:-1,setsar=1,format=yuv420p,tpad=stop=-1:stop_mode=clone[v];[${c.has_audio ? "0:a:0" : "1:a:0"}]aresample=async=1:first_pts=0,apad[a]`,
          "-map", "[v]", "-map", "[a]", "-t", len, "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-video_track_timescale", "30000", "-c:a", "pcm_s16le", "-ar", "48000", "-ac", "2", `clip${i}.mov`], { cwd: dir });
        made[i] = true;
      } catch (e) { if (fs.existsSync(film)) throw e; } // Its game was deleted meanwhile, so the video goes on without it.
      run("UPDATE album_exports SET progress=? WHERE id=?", ++done / (cuts.length + 1), id);
    };
    await Promise.all([0, 1].map(async () => { while (next < cuts.length) { const i = next++; await cut(cuts[i], i); } }));
    const parts = cuts.map((_, i) => i).filter((i) => made[i]);
    if (!parts.length) throw new Error("The games these clips came from have been deleted.");
    await fsp.writeFile(path.join(dir, "list.txt"), parts.map((i) => `file 'clip${i}.mov'`).join("\n"));
    await ffmpeg(["-f", "concat", "-safe", "0", "-i", "list.txt", "-map", "0:v:0", "-map", "0:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "out.mp4"], { cwd: dir });
    const { duration } = await probe(path.join(dir, "out.mp4"));
    await fsp.rename(path.join(dir, "out.mp4"), path.join(dirs.albums, `${id}.mp4`));
    run("UPDATE album_exports SET status='ready', progress=1, file=?, duration=?, clip_count=? WHERE id=?", `${id}.mp4`, duration, parts.length, id);
  } catch (e) {
    console.error("[album]", e);
    run("UPDATE album_exports SET status='failed', error=? WHERE id=?", (e as Error).message, id);
  } finally {
    run("UPDATE album_exports SET spec=NULL WHERE id=?", id);
    await fsp.rm(dir, { recursive: true, force: true });
  }
}

const WORKING = "('queued','rendering')";
export async function deleteExport(id: string) {
  if (one(`SELECT id FROM album_exports WHERE id=? AND status IN ${WORKING}`, id)) return "Wait for this video to finish first.";
  run("DELETE FROM album_exports WHERE id=?", id);
  await removeMedia("albums", id);
  return null;
}

/** Removes an opponent with their clips, albums and exported videos. The games they came from stay. */
export async function deleteOpponent(id: string) {
  if (one("SELECT id FROM games WHERE opponent_id=? AND (status='processing' OR ai_status='running')", id) || one(`SELECT id FROM album_exports WHERE opponent_id=? AND status IN ${WORKING}`, id)) return "A game or video for this opponent is still being worked on. Wait for it to finish first.";
  const files = all<{ id: string }>("SELECT id FROM album_exports WHERE opponent_id=?", id);
  db().transaction(() => run("DELETE FROM opponents WHERE id=?", id))();
  for (const f of files) await removeMedia("albums", f.id);
  return null;
}
