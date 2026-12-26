import "server-only";
import fsp from "node:fs/promises";
import path from "node:path";
import { all, dirs, newId, one, run } from "./db";
import { enqueue, exec, FFMPEG, ffmpeg, probe } from "./ffmpeg";
import { INTRO, playType, type BuilderClip, type Framing, type Player, type ReelKind, type Tag, type Team } from "./types";

export type Clip = Tag & { file: string; has_audio: number; gw: number; gh: number; title: string; length: number };
/** One play in a reel, in order. Without times, the play's own start and end are used. */
export type Cut = { id: string; start?: number; end?: number };

const LIMIT = { coach: 240, social: 60 };
const LONGEST = 600;

export function playerClips(playerId: string) {
  return all<Clip>(`SELECT t.*, g.file, g.has_audio, g.width gw, g.height gh, g.title, g.duration length FROM tags t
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

/** Every play a reel could use: the suggested ones first, in reel order, then the rest with starred plays first. */
export function builderClips(playerId: string, kind: ReelKind): { clips: BuilderClip[]; picks: string[] } {
  const clips = playerClips(playerId), top = pickTop(clips, kind);
  const rest = clips.filter((c) => !top.includes(c))
    .sort((a, b) => b.starred - a.starred || playType(b.type).weight - playType(a.type).weight || a.t - b.t);
  return {
    clips: [...top, ...rest].map(({ id, game_id, type, t, start, end, starred, title, length }) => ({ id, game_id, type, t, start, end, starred, title, length })),
    picks: top.map((c) => c.id),
  };
}

/** Trims belong to this reel only. The tagged play keeps its own start and end. `allow` gets the games used and can throw to stop it. */
export function createReel(playerId: string, kind: ReelKind, cuts?: Cut[], framing: Framing = "full", allow?: (games: string[]) => void) {
  const clips = playerClips(playerId);
  const chosen = !cuts?.length ? pickTop(clips, kind) : cuts.filter((x, i) => cuts.findIndex((y) => y.id === x.id) === i).map((x) => {
    const c = clips.find((y) => y.id === x.id);
    if (!c) throw new Error("One of these plays is no longer tagged for this player. Reload the page and try again.");
    const start = Math.max(0, x.start ?? c.start), end = Math.min(c.length, x.end ?? c.end);
    if (!Number.isFinite(start) || !Number.isFinite(end)) throw new Error("Clip times must be numbers.");
    if (end - start < 0.99) throw new Error("A clip has to be at least 1 second long.");
    return { ...c, start, end };
  });
  if (!chosen.length) throw new Error("Tag at least one play for this player first. Turnovers are left out unless starred.");
  if (chosen.reduce((n, c) => n + c.end - c.start, 0) > LONGEST) throw new Error("A reel can be up to 10 minutes long. Take out or shorten some plays.");
  allow?.([...new Set(chosen.map((c) => c.game_id))]);
  return queueReel(playerId, kind, chosen, framing);
}

/** Queues a reel from an exact list of clips. */
export function queueReel(playerId: string, kind: ReelKind, clips: Clip[], framing: Framing = "full") {
  const id = newId();
  run("INSERT INTO reels (id, player_id, kind, clip_count) VALUES (?,?,?,?)", id, playerId, kind, clips.length);
  enqueue(() => render(id, playerId, kind, clips, framing));
  return id;
}

// The bundled font covers Latin-1. Other accents fall back to the plain letter rather than an empty box.
const clean = (s: string) => [...s.normalize("NFC")].map((c) =>
  c.charCodeAt(0) < 256 ? c : c === "\u2019" ? "'" : c.normalize("NFD")[0].charCodeAt(0) < 256 ? c.normalize("NFD")[0] : "").join("").trim();

// Used in order until one can be copied. The first is bundled; the rest come with Windows, macOS and most Linux systems.
const SYSTEM = ["C:/Windows/Fonts/arialbd.ttf", "/System/Library/Fonts/Supplemental/Arial Bold.ttf", "/Library/Fonts/Arial Bold.ttf",
  "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/dejavu-sans-fonts/DejaVuSans-Bold.ttf", "/usr/share/fonts/TTF/DejaVuSans-Bold.ttf",
  "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"];

/** Puts bold.ttf and semi.ttf in the work folder. Returns how wide a letter runs compared with its size, or 0 when no text can be drawn. */
export async function loadFonts(dir: string, bundled = path.join(/* turbopackIgnore: true */ process.cwd(), "assets", "fonts")) {
  // Some FFmpeg builds leave out text drawing. The reel is still cut, just without labels.
  if (!/\bdrawtext\b/.test(await exec(FFMPEG, ["-hide_banner", "-filters"]))) { console.warn("[reel] This FFmpeg can't draw text, so reels have no labels or intro card."); return 0; }
  const copy = async (from: string, to: string) => { try { await fsp.copyFile(from, path.join(dir, to)); return true; } catch { return false; } };
  if (await copy(path.join(bundled, "barlow-condensed-700.ttf"), "bold.ttf") && await copy(path.join(bundled, "barlow-condensed-600.ttf"), "semi.ttf")) return 0.46;
  for (const f of SYSTEM) if (await copy(f, "bold.ttf") && await copy(f, "semi.ttf")) return 0.72;
  console.warn("[reel] No font was found, so reels have no labels or intro card.");
  return 0;
}

type Text = { text: string; size: number; x: string; y: string | number; color?: string; bold?: boolean; box?: string };

/** Text goes through files in the work folder, so names never need filter escaping. */
class Card {
  n = 0;
  dir: string;
  prefix: string;
  constructor(dir: string, prefix: string) { this.dir = dir; this.prefix = prefix; }
  /** Returns drawtext filters, each with a leading comma, so having no text is fine too. */
  async draw(items: Text[]) {
    const parts: string[] = [];
    for (const i of items) {
      const text = clean(i.text);
      if (!text) continue;
      const f = `${this.prefix}-${this.n++}.txt`;
      await fsp.writeFile(path.join(this.dir, f), text);
      parts.push(`drawtext=fontfile=${i.bold === false ? "semi" : "bold"}.ttf:textfile=${f}:expansion=none:fontsize=${Math.round(i.size)}`
        + `:fontcolor=${i.color ?? "white"}:x=${i.x}:y=${i.y}${i.box ? `:box=1:boxcolor=${i.box}:boxborderw=26` : ""}`);
    }
    return parts.map((p) => `,${p}`).join("");
  }
}

async function render(id: string, playerId: string, kind: ReelKind, clips: Clip[], framing: Framing) {
  const dir = path.join(dirs.tmp, `reel-${id}`);
  try {
    run("UPDATE reels SET status='rendering' WHERE id=?", id);
    await fsp.mkdir(dir, { recursive: true });
    const letter = await loadFonts(dir), intro = kind === "coach" && letter ? INTRO : 0;
    const fit = (text: string, max: number, width: number) => Math.min(max, width / (Math.max(1, text.length) * letter));
    const player = one<Player>("SELECT * FROM players WHERE id=?", playerId)!;
    const team = one<Team>("SELECT * FROM teams WHERE id=?", player.team_id)!;
    const [W, H] = kind === "social" ? [1080, 1920] : clips.some((c) => c.gh >= 1000) ? [1920, 1080] : [1280, 720];
    // Identical settings on every part let the final join copy video without re-encoding it.
    const enc = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-video_track_timescale", "30000",
      "-c:a", "pcm_s16le", "-ar", "48000", "-ac", "2"];
    const parts: string[] = [];

    if (intro) {
      const u = H / 1080, x = String(Math.round(W * 0.08));
      const facts = [player.position, player.height, player.grad_year && `Class of ${player.grad_year}`,
        player.gpa != null && `${player.gpa.toFixed(2)} GPA`].filter(Boolean).join("  ·  ");
      const name = `#${player.jersey} ${player.name}`.toUpperCase(), nameSize = fit(name, 190 * u, W * 0.84);
      const text = await new Card(dir, "intro").draw([
        { text: name, size: nameSize, x, y: `${Math.round(H * 0.4)}-text_h` },
        { text: facts, size: fit(facts, 66 * u, W * 0.84), x, y: Math.round(H * 0.485), color: "0xfafafa", bold: false },
        // Nothing sits lower than this: on a phone, the player's controls cover the bottom third.
        { text: team.name, size: fit(team.name, 48 * u, W * 0.84), x, y: Math.round(H * 0.575), color: "0xa1a1aa", bold: false },
        { text: "TAPD", size: 44 * u, x: `w-text_w-${Math.round(W * 0.05)}`, y: Math.round(H * 0.08), color: "white@0.5" },
      ]);
      await ffmpeg(["-f", "lavfi", "-i", `color=c=0x09090b:s=${W}x${H}:r=30`, "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo",
        "-t", String(intro), "-vf", `drawbox=x=0:y=0:w=${Math.round(W * 0.012)}:h=${H}:color=0x7c3aed:t=fill,drawbox=x=${x}:y=${Math.round(H * 0.435)}:w=${Math.round(W * 0.07)}:h=${Math.round(H * 0.009)}:color=0x7c3aed:t=fill${text},setsar=1`, ...enc, "intro.mov"], { cwd: dir });
      parts.push("intro.mov");
    }

    // Whole frames only, so each clip's sound and picture end together.
    const span = (c: Clip) => Math.max(15, Math.round((c.end - c.start) * 30)) / 30;
    let done = 0;
    const cut = async (c: Clip, i: number) => {
      const len = span(c);
      const inside = `scale=${W}:${H}:force_original_aspect_ratio=decrease:force_divisible_by=2`, fill = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`;
      // The backdrop is blurred at quarter size. It looks the same as boxblur=24:6 at full size and takes a fifth of the time.
      const picture = kind === "coach" ? `${inside},pad=${W}:${H}:-1:-1` : framing === "zoomed" ? fill
        : `split[a][b];[a]scale=${W / 4}:${H / 4}:force_original_aspect_ratio=increase,crop=${W / 4}:${H / 4},boxblur=6:6,eq=brightness=-0.15,scale=${W}:${H}[back];[b]${inside}[front];[back][front]overlay=(W-w)/2:(H-h)/2`;
      let text = "";
      if (kind === "social" && letter) {
        const label = `#${player.jersey} ${player.name} · ${playType(c.type).label}`.toUpperCase();
        // Kept inside the area Instagram and TikTok leave free of buttons and captions.
        text = await new Card(dir, `c${i}`).draw([
          { text: label, size: fit(label, 84, 880), x: "(w-text_w)/2", y: 300, box: "0x09090b@0.78" },
          { text: "TAPD", size: 52, x: "(w-text_w)/2", y: 1540, color: "white@0.65" },
        ]);
      }
      await ffmpeg(["-ss", c.start.toFixed(3), "-t", len.toFixed(3), "-i", path.join(dirs.games, c.file),
        ...(c.has_audio ? [] : ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]),
        // The last frame is held if the film's picture stops a moment before its sound.
        "-filter_complex", `[0:v:0]fps=30,format=yuv420p,${picture}${text},setsar=1,tpad=stop=-1:stop_mode=clone[v]`,
        "-map", "[v]", "-map", c.has_audio ? "0:a:0" : "1:a:0", "-t", len.toFixed(3),
        "-af", `aresample=async=1:first_pts=0,apad,afade=t=in:d=0.05,afade=t=out:st=${(len - 0.08).toFixed(3)}:d=0.08`,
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
    // Trimming can leave the tagged moment outside the clip.
    const moment = (c: Clip) => Math.min(c.end, Math.max(c.start, c.t));
    await ffmpeg(["-ss", kind === "coach" ? String(Math.min(p.duration - 0.2, intro + (moment(clips[0]) - clips[0].start) * 0.8)) : String(p.duration / 3), "-i", path.join(dirs.reels, file), "-frames:v", "1", "-update", "1",
      "-vf", `scale=${kind === "coach" ? 1280 : 640}:-2`, path.join(dirs.reels, `${id}.jpg`)]);
    let at = intro;
    clips.forEach((c, i) => {
      run("INSERT INTO reel_clips (reel_id,idx,type,title,t,at) VALUES (?,?,?,?,?,?)", id, i, c.type, c.title, moment(c), at);
      at += span(c);
    });
    run("UPDATE reels SET status='ready', progress=1, file=?, duration=? WHERE id=?", file, p.duration, id);
  } catch (e) {
    run("UPDATE reels SET status='failed', error=? WHERE id=?", (e as Error).message, id);
  } finally {
    await fsp.rm(dir, { recursive: true, force: true });
  }
}
