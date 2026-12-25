import "server-only";
import fsp from "node:fs/promises";
import path from "node:path";
import { all, dirs, newId, one, run } from "./db";
import { enqueue, ffmpeg, probe } from "./ffmpeg";
import { playType, type Player, type ReelKind, type Tag, type Team } from "./types";

export type Clip = Tag & { file: string; has_audio: number; gw: number; gh: number; title: string };

const LIMIT = { coach: 240, social: 60 };
export const INTRO = 3;

export function playerClips(playerId: string) {
  return all<Clip>(`SELECT t.*, g.file, g.has_audio, g.width gw, g.height gh, g.title FROM tags t
    JOIN games g ON g.id=t.game_id WHERE t.player_id=? AND g.status='ready' ORDER BY g.created_at DESC, t.t`, playerId);
}

/** Best first: starred, then by play type. Skips turnovers and plays that mostly repeat a better clip. */
export function pickTop(clips: Clip[], kind: ReelKind) {
  const ranked = clips.filter((c) => c.starred || playType(c.type).weight > 0)
    .sort((a, b) => b.starred - a.starred || playType(b.type).weight - playType(a.type).weight || a.t - b.t);
  const out: Clip[] = [];
  let total = 0;
  for (const c of ranked) {
    const len = c.end - c.start;
    const repeat = out.some((o) => o.game_id === c.game_id
      && Math.min(o.end, c.end) - Math.max(o.start, c.start) > 0.5 * Math.min(len, o.end - o.start));
    if (repeat || (out.length && total + len > LIMIT[kind])) continue;
    out.push(c);
    total += len;
  }
  return out;
}

export function createReel(playerId: string, kind: ReelKind, tagIds?: string[]) {
  const clips = playerClips(playerId);
  const chosen = tagIds?.length
    ? tagIds.map((id) => clips.find((c) => c.id === id)).filter((c): c is Clip => !!c)
    : pickTop(clips, kind);
  if (!chosen.length) throw new Error("Tag at least one play for this player first. Turnovers are left out unless starred.");
  return queueReel(playerId, kind, chosen);
}

/** Queues a reel from an exact list of clips. */
export function queueReel(playerId: string, kind: ReelKind, clips: Clip[]) {
  const id = newId();
  run("INSERT INTO reels (id, player_id, kind, clip_count) VALUES (?,?,?,?)", id, playerId, kind, clips.length);
  enqueue(() => render(id, playerId, kind, clips));
  return id;
}

// The bundled font covers Latin-1. Other accents fall back to the plain letter rather than an empty box.
const clean = (s: string) => [...s.normalize("NFC")].map((c) =>
  c.charCodeAt(0) < 256 ? c : c === "\u2019" ? "'" : c.normalize("NFD")[0].charCodeAt(0) < 256 ? c.normalize("NFD")[0] : "").join("").trim();

type Text = { text: string; size: number; x: string; y: string | number; color?: string; bold?: boolean; border?: number; box?: string };

/** Text goes through files in the work folder, so names never need filter escaping. */
class Card {
  n = 0;
  dir: string;
  prefix: string;
  constructor(dir: string, prefix: string) { this.dir = dir; this.prefix = prefix; }
  async draw(items: Text[]) {
    const parts: string[] = [];
    for (const i of items) {
      const text = clean(i.text);
      if (!text) continue;
      const f = `${this.prefix}-${this.n++}.txt`;
      await fsp.writeFile(path.join(this.dir, f), text);
      parts.push(`drawtext=fontfile=${i.bold === false ? "semi" : "bold"}.ttf:textfile=${f}:expansion=none:fontsize=${Math.round(i.size)}`
        + `:fontcolor=${i.color ?? "white"}:x=${i.x}:y=${i.y}${i.border ? `:borderw=${i.border}:bordercolor=black@0.75` : ""}${i.box ? `:box=1:boxcolor=${i.box}:boxborderw=22` : ""}`);
    }
    return parts.join(",");
  }
}

const fit = (text: string, max: number, width: number) => Math.min(max, width / (Math.max(1, text.length) * 0.46));

async function render(id: string, playerId: string, kind: ReelKind, clips: Clip[]) {
  const dir = path.join(dirs.tmp, `reel-${id}`);
  try {
    run("UPDATE reels SET status='rendering' WHERE id=?", id);
    await fsp.mkdir(dir, { recursive: true });
    const fonts = path.join(/* turbopackIgnore: true */ process.cwd(), "assets", "fonts");
    await fsp.copyFile(path.join(fonts, "barlow-condensed-700.ttf"), path.join(dir, "bold.ttf"));
    await fsp.copyFile(path.join(fonts, "barlow-condensed-600.ttf"), path.join(dir, "semi.ttf"));
    const player = one<Player>("SELECT * FROM players WHERE id=?", playerId)!;
    const team = one<Team>("SELECT * FROM teams WHERE id=?", player.team_id)!;
    const [W, H] = kind === "social" ? [1080, 1920] : clips.some((c) => c.gh >= 1000) ? [1920, 1080] : [1280, 720];
    // Identical settings on every part let the final join copy video without re-encoding it.
    const enc = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-video_track_timescale", "30000",
      "-c:a", "pcm_s16le", "-ar", "48000", "-ac", "2"];
    const parts: string[] = [];

    if (kind === "coach") {
      const u = H / 1080;
      const facts = [player.position, player.grad_year && `Class of ${player.grad_year}`, player.height,
        player.gpa != null && `${player.gpa.toFixed(2)} GPA`].filter(Boolean).join("   |   ").toUpperCase();
      const name = player.name.toUpperCase();
      const nameSize = fit(name, 170 * u, W * 0.84);
      const text = await new Card(dir, "intro").draw([
        { text: `#${player.jersey}`, size: 210 * u, x: String(W * 0.08), y: H * 0.06, color: "0x7c3aed" },
        { text: name, size: nameSize, x: String(W * 0.08), y: Math.round(H * 0.44 - nameSize) },
        { text: facts, size: fit(facts, 60 * u, W * 0.9), x: String(W * 0.08), y: H * 0.475, color: "0xfafafa", bold: false },
        // Nothing sits lower than this: on a phone, the player's controls cover the bottom third.
        { text: `${team.name}  ${team.season}`.toUpperCase(), size: 40 * u, x: String(W * 0.08), y: H * 0.56, color: "0xa1a1aa", bold: false },
        { text: "TAPD", size: 44 * u, x: `w-text_w-${Math.round(W * 0.05)}`, y: H * 0.08, color: "white@0.45" },
      ]);
      await ffmpeg(["-f", "lavfi", "-i", `color=c=0x09090b:s=${W}x${H}:r=30`, "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo",
        "-t", String(INTRO), "-vf", `drawbox=x=0:y=0:w=${Math.round(W * 0.012)}:h=${H}:color=0x7c3aed:t=fill,${text},setsar=1`, ...enc, "intro.mov"], { cwd: dir });
      parts.push("intro.mov");
    }

    let done = 0;
    const cut = async (c: Clip, i: number) => {
      const len = Math.max(0.5, c.end - c.start);
      const vf = kind === "coach"
        ? [`scale=${W}:${H}:force_original_aspect_ratio=decrease`, `pad=${W}:${H}:-1:-1`]
        : [`scale=${W}:${H}:force_original_aspect_ratio=increase`, `crop=${W}:${H}`];
      if (kind === "social") {
        const last = player.name.trim().replace(/[\s,]+(jr|sr|ii|iii|iv)\.?$/i, "").split(/\s+/).pop()!.toUpperCase();
        const who = `#${player.jersey} ${last}`;
        const what = playType(c.type).label.toUpperCase();
        // Kept inside the area Instagram and TikTok leave free of buttons and captions.
        vf.push(await new Card(dir, `c${i}`).draw([
          { text: what, size: fit(what, 190, 900), x: "(w-text_w)/2", y: 250, border: 8 },
          { text: who, size: fit(who, 110, 860), x: "(w-text_w)/2", y: 1350, box: "0x7c3aed" },
          { text: "TAPD", size: 38, x: "(w-text_w)/2", y: 1500, color: "white@0.55", bold: false },
        ]));
      }
      vf.push("setsar=1", "fps=30");
      await ffmpeg(["-ss", c.start.toFixed(3), "-t", len.toFixed(3), "-i", path.join(dirs.games, c.file),
        ...(c.has_audio ? [] : ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]),
        "-map", "0:v:0", "-map", c.has_audio ? "0:a:0" : "1:a:0", "-t", len.toFixed(3),
        "-vf", vf.join(","), "-af", `aresample=async=1:first_pts=0,apad,afade=t=in:d=0.05,afade=t=out:st=${(len - 0.08).toFixed(3)}:d=0.08`,
        ...enc, `clip${i}.mov`], { cwd: dir });
      run("UPDATE reels SET progress=? WHERE id=?", ++done / (clips.length + 1), id);
    };
    // Two cuts at once: x264 already uses several cores per cut.
    let next = 0;
    await Promise.all([0, 1].map(async () => { while (next < clips.length) { const i = next++; await cut(clips[i], i); } }));
    clips.forEach((_, i) => parts.push(`clip${i}.mov`));

    await fsp.writeFile(path.join(dir, "list.txt"), parts.map((p) => `file '${p}'`).join("\n"));
    const file = `${id}.mp4`;
    await ffmpeg(["-f", "concat", "-safe", "0", "-i", "list.txt", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
      "-movflags", "+faststart", "out.mp4"], { cwd: dir });
    const p = await probe(path.join(dir, "out.mp4"));
    await fsp.rename(path.join(dir, "out.mp4"), path.join(dirs.reels, file));
    await ffmpeg(["-ss", kind === "coach" ? String(Math.min(p.duration - 0.2, INTRO + (clips[0].t - clips[0].start) * 0.8)) : String(p.duration / 3), "-i", path.join(dirs.reels, file), "-frames:v", "1", "-update", "1",
      "-vf", `scale=${kind === "coach" ? 1280 : 640}:-2`, path.join(dirs.reels, `${id}.jpg`)]);
    let at = kind === "coach" ? INTRO : 0;
    clips.forEach((c, i) => {
      run("INSERT INTO reel_clips (reel_id,idx,type,title,t,at) VALUES (?,?,?,?,?,?)", id, i, c.type, c.title, c.t, at);
      at += Math.max(0.5, c.end - c.start);
    });
    run("UPDATE reels SET status='ready', progress=1, file=?, duration=? WHERE id=?", file, p.duration, id);
  } catch (e) {
    run("UPDATE reels SET status='failed', error=? WHERE id=?", (e as Error).message, id);
  } finally {
    await fsp.rm(dir, { recursive: true, force: true });
  }
}
