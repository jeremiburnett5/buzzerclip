import "server-only";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { all, db, dirs, newId, one, run } from "./db";
import { enqueue, exec, FFMPEG, ffmpeg, probe } from "./ffmpeg";
import { mailUrl } from "./mail";
import { beatFile, holdSong, reelSong } from "./music";
import { reelReady } from "./notify";
import { defaultLook, HOLD, holdOf, INTRO, OUTRO, playType, spotIn, type BuilderClip, type Look, type Player, type ReelKind, type Tag, type Team } from "./types";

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
    clips: [...top, ...rest].map((c) => ({ id: c.id, game_id: c.game_id, type: c.type, t: c.t, start: c.start, end: c.end, starred: c.starred, spot_t: c.spot_t, title: c.title, length: c.length,
      off_zoom: c.spot_t != null && !spotIn(c, 1080, 1920, true) })),
    picks: top.map((c) => c.id),
  };
}

/** Trims belong to this reel only. The tagged play keeps its own start and end. `allow` gets the games used and can throw to stop it. */
export function createReel(playerId: string, kind: ReelKind, cuts?: Cut[], look: Look = defaultLook(kind), allow?: (games: string[]) => void) {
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
  if (chosen.reduce((n, c) => n + c.end - c.start + holdOf(c), 0) > LONGEST) throw new Error("A reel can be up to 10 minutes long. Take out or shorten some plays.");
  allow?.([...new Set(chosen.map((c) => c.game_id))]);
  return queueReel(playerId, kind, chosen, look);
}

/** Everything a reel is made from. Saved while it waits, so a restart can cut it again exactly as asked. */
type Spec = { clips: Clip[]; look: Look };

/** Queues a reel from an exact list of clips. */
export function queueReel(playerId: string, kind: ReelKind, clips: Clip[], look: Look = defaultLook(kind)) {
  const id = newId();
  if (look.music?.track === "song") holdSong(playerId, id);
  db().transaction(() => {
    run("INSERT INTO reels (id, player_id, kind, clip_count) VALUES (?,?,?,?)", id, playerId, kind, clips.length);
    run("INSERT INTO reel_jobs (reel_id, spec) VALUES (?,?)", id, JSON.stringify({ clips, look } satisfies Spec));
  })();
  enqueue(() => render(id, playerId, kind, { clips, look }));
  return id;
}

/** Queues a reel again after a restart. False when what it was made from is gone. */
export function resumeReel(id: string) {
  const r = one<{ player_id: string; kind: ReelKind; spec: string }>("SELECT r.player_id, r.kind, j.spec FROM reels r JOIN reel_jobs j ON j.reel_id=r.id WHERE r.id=?", id);
  if (!r) return false;
  const spec = JSON.parse(r.spec) as Spec;
  if (!spec.clips.every((c) => fs.existsSync(path.join(dirs.games, c.file))) || (spec.look.music?.track === "song" && !fs.existsSync(reelSong(id)))) return false;
  run("UPDATE reels SET status='queued', progress=0, error=NULL WHERE id=?", id);
  enqueue(() => render(id, r.player_id, r.kind, spec));
  return true;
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

type Text = { text: string; size: number; x: string; y: string | number; color?: string; bold?: boolean; box?: string; pad?: number };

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
        + `:fontcolor=${i.color ?? "white"}:x=${i.x}:y=${i.y}${i.box ? `:box=1:boxcolor=${i.box}:boxborderw=${i.pad ?? 26}` : ""}`);
    }
    return parts.map((p) => `,${p}`).join("");
  }
}

/** The web address of a player's recruiting page, split where it can wrap. Nothing until the app has a public address, since a localhost link would be dead for everyone else. */
function pageLink(slug: string) {
  const at = mailUrl(), host = at && URL.canParse(at) && new URL(at).host;
  return host && !/^(localhost|127\.|\[?::1)/.test(host) ? [host, `/p/${slug}`] : null;
}

const GAME_LEVEL = { off: 0, low: 0.35, full: 1 };
const PURPLE = "0x7c3aed", GREY = "0xa1a1aa";

async function render(id: string, playerId: string, kind: ReelKind, { clips, look }: Spec) {
  // A folder of its own each time, since an FFmpeg left over from before a restart may still be writing to the last one.
  const dir = path.join(dirs.tmp, `reel-${id}-${newId()}`);
  try {
    run("UPDATE reels SET status='rendering' WHERE id=?", id);
    await fsp.mkdir(dir, { recursive: true });
    const letter = await loadFonts(dir), intro = letter ? INTRO[kind] : 0, outro = letter ? OUTRO : 0, tall = kind === "social";
    const fit = (text: string, max: number, width: number) => Math.min(max, width / (Math.max(1, text.length) * letter));
    const player = one<Player>("SELECT * FROM players WHERE id=?", playerId)!;
    const team = one<Team>("SELECT * FROM teams WHERE id=?", player.team_id)!;
    const [W, H] = tall ? [1080, 1920] : clips.some((c) => c.gh >= 1000) ? [1920, 1080] : [1280, 720];
    // Identical settings on every part let the final join copy video without re-encoding it.
    const enc = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-video_track_timescale", "30000",
      "-c:a", "pcm_s16le", "-ar", "48000", "-ac", "2"];
    // Trimming can leave the tagged moment outside the clip.
    const moment = (c: Clip) => Math.min(c.end, Math.max(c.start, c.t));
    // Fades use the clips' own first and last frames instead of overlapping them, so sound and picture never drift.
    const [fadeIn, fadeOut] = { cut: [0, 0], fade: [0.1, 0.1], flash: [0.14, 0.06] }[look.transition], paint = look.transition === "flash" ? "white" : "black";
    const joins = (len: number, first = true, last = true) => (fadeIn && first ? `,fade=t=in:st=0:d=${fadeIn}:color=${paint}` : "") + (fadeOut && last ? `,fade=t=out:st=${(len - fadeOut).toFixed(3)}:d=${fadeOut}:color=${paint}` : "");
    const left = Math.round(W * 0.08), wide = W * 0.84, u = H / 1080;
    /** Text that slides in from the left and settles. */
    const slide = (wait: number) => `'${left}-${Math.round(W * 0.35)}*pow(max(0,1-max(0,t-${wait})/0.3),3)'`;
    const bar = (y: number, h: number, w = 0.07) => `drawbox=x=${left}:y=${Math.round(y)}:w=${Math.round(W * w)}:h=${Math.round(h)}:color=${PURPLE}:t=fill`;
    const edge = `drawbox=x=0:y=0:w=${Math.round(W * (tall ? 0.022 : 0.012))}:h=${H}:color=${PURPLE}:t=fill`;
    /** A still card with silence under it. `back` is a picture to sit behind the words. */
    const card = async (name: string, len: number, shapes: string[], text: Text[], join: string, back?: string) => {
      const words = await new Card(dir, name).draw(text);
      await ffmpeg([...(back ? ["-loop", "1", "-framerate", "30", "-i", back] : ["-f", "lavfi", "-i", `color=c=0x09090b:s=${W}x${H}:r=30`]), "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo",
        "-t", String(len), "-vf", `${[...(back ? [`scale=${W}:${H}`] : []), "format=yuv420p", ...shapes].join(",")}${words}${join},setsar=1`, ...enc, `${name}.mov`], { cwd: dir });
    };

    if (intro && tall) {
      // The first play, blurred and darkened, so the card already feels like part of the edit.
      await ffmpeg(["-ss", moment(clips[0]).toFixed(3), "-i", path.join(dirs.games, clips[0].file), "-frames:v", "1", "-update", "1",
        "-vf", `scale=270:480:force_original_aspect_ratio=increase,crop=270:480,boxblur=9:3,eq=brightness=-0.12:contrast=0.8:saturation=0.7,drawbox=color=0x09090b@0.62:t=fill,drawbox=color=${PURPLE}@0.1:t=fill`, "back.png"], { cwd: dir }).catch(() => {});
      // Split after dropping what the font can't draw, so a missing word never leaves a hole.
      const words = clean(player.name).toUpperCase().trim().split(/\s+/), first = words.length > 1 ? words.slice(0, -1).join(" ") : "", last = words.at(-1)!;
      const facts = [player.position, player.height, player.grad_year && `Class of ${player.grad_year}`].filter(Boolean).join("  ·  ");
      const big = fit(last, 290, wide), small = Math.min(fit(first, 290, wide), big);
      // Stacked from the bottom up, going by the height of a capital letter.
      const cap = (size: number) => size * 0.72, firstAt = Math.round(965 - cap(big) - 42), jerseyAt = Math.round(first ? firstAt - cap(small) - 52 : firstAt);
      // Kept clear of the top and bottom, where Instagram and TikTok put their own buttons and captions.
      await card("intro", intro, [edge, bar(1010, 18, 0.3)], [
        { text: `#${player.jersey}`, size: 230, x: slide(0), y: `${jerseyAt}-text_h`, color: "0xa78bfa" },
        { text: first, size: small, x: slide(0.05), y: `${firstAt}-text_h` },
        { text: last, size: big, x: slide(0.1), y: `965-text_h` },
        { text: facts, size: fit(facts, 88, wide), x: slide(0.15), y: 1080 },
        { text: team.name, size: fit(team.name, 68, wide), x: slide(0.2), y: 1200, color: "0xd4d4d8", bold: false },
      ], joins(intro, false), fs.existsSync(path.join(dir, "back.png")) ? "back.png" : undefined);
    } else if (intro) {
      const facts = [player.position, player.height, player.grad_year && `Class of ${player.grad_year}`,
        player.gpa != null && `${player.gpa.toFixed(2)} GPA`].filter(Boolean).join("  ·  ");
      const name = `#${player.jersey} ${player.name}`.toUpperCase(), x = String(left);
      await card("intro", intro, [edge, bar(H * 0.435, H * 0.009)], [
        { text: name, size: fit(name, 190 * u, wide), x, y: `${Math.round(H * 0.4)}-text_h` },
        { text: facts, size: fit(facts, 66 * u, wide), x, y: Math.round(H * 0.485), color: "0xfafafa", bold: false },
        // Nothing sits lower than this: on a phone, the player's controls cover the bottom third.
        { text: team.name, size: fit(team.name, 48 * u, wide), x, y: Math.round(H * 0.575), color: GREY, bold: false },
        { text: "TAPD", size: 44 * u, x: `w-text_w-${Math.round(W * 0.05)}`, y: Math.round(H * 0.08), color: "white@0.5" },
      ], joins(intro, false));
    }

    // Whole frames only, so each clip's sound and picture end together.
    const span = (c: Clip) => Math.max(15, Math.round((c.end - c.start) * 30)) / 30;
    /** The spotlight a clip gets in this picture, with the frame it freezes on. */
    const spotlight = (c: Clip) => {
      const at = holdOf(c) ? spotIn(c, W, H, tall && look.framing === "zoomed") : null;
      return at && { ...at, frame: Math.min(Math.round((c.spot_t! - c.start) * 30), Math.round(span(c) * 30) - 1) };
    };
    /** How long a clip runs in the reel. A spotlight adds the time it stands still. */
    const runs = (c: Clip) => span(c) + (spotlight(c) ? HOLD : 0);
    let done = 0;
    const cut = async (c: Clip, i: number) => {
      const film = span(c), len = runs(c), spot = spotlight(c);
      const inside = `scale=${W}:${H}:force_original_aspect_ratio=decrease:force_divisible_by=2`, fill = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`;
      // The backdrop is blurred at quarter size. It looks the same as boxblur=24:6 at full size and takes a fifth of the time.
      const picture = !tall ? `${inside},pad=${W}:${H}:-1:-1` : look.framing === "zoomed" ? fill
        : `split[a][b];[a]scale=${W / 4}:${H / 4}:force_original_aspect_ratio=increase,crop=${W / 4}:${H / 4},boxblur=6:6,eq=brightness=-0.15,scale=${W}:${H}[back];[b]${inside}[front];[back][front]overlay=(W-w)/2:(H-h)/2`;
      const items: Text[] = [], play = playType(c.type).label;
      if (tall) {
        const label = `#${player.jersey} ${player.name} · ${play}`.toUpperCase();
        // Kept inside the area Instagram and TikTok leave free of buttons and captions.
        if (look.labels) items.push({ text: label, size: fit(label, 84, 880), x: "(w-text_w)/2", y: 300, box: "0x09090b@0.78" });
        items.push({ text: "TAPD", size: 52, x: "(w-text_w)/2", y: 1540, color: "white@0.65" });
      } else if (look.labels) items.push({ text: `#${player.jersey} · ${play}`, size: 38 * u, x: String(Math.round(W * 0.035)), y: `h-text_h-${Math.round(H * 0.06)}`, color: "white@0.9", box: "0x09090b@0.55", pad: Math.round(14 * u) });
      const text = letter ? await new Card(dir, `c${i}`).draw(items) : "";
      const fades = `afade=t=in:d=${fadeIn || 0.05},afade=t=out:st=${(len - (fadeOut || 0.08)).toFixed(3)}:d=${fadeOut || 0.08}`;
      // The last frame is held if the film's picture stops a moment before its sound.
      const tail = `setsar=1,tpad=stop=-1:stop_mode=clone${joins(len)}[v]`, sound = c.has_audio ? "0:a:0" : "1:a:0";
      let graph = `[0:v:0]fps=30,format=yuv420p,${picture}${text},${tail};[${sound}]aresample=async=1:first_pts=0,apad,${fades}[a]`;
      if (spot) {
        const at = (spot.frame / 30).toFixed(3), ring = `ring${i}.png`, r = spot.size / 2, line = Math.max(3, spot.size * 0.028);
        // A purple ring with a thin dark edge, so it shows on a light floor and a dark crowd alike.
        const off = `abs(hypot(X-${r}+0.5,Y-${r}+0.5)-${(r - line * 2).toFixed(2)})`, edge = `clip(${(line * 1.6).toFixed(2)}-${off},0,1)`, core = `clip(${line.toFixed(2)}-${off},0,1)`;
        await ffmpeg(["-f", "lavfi", "-i", `color=black:s=${spot.size}x${spot.size},format=rgba,geq=r='9+130*${core}':g='9+83*${core}':b='11+235*${core}':a='255*max(${core},0.55*${edge})'`, "-frames:v", "1", "-update", "1", ring], { cwd: dir });
        // The picture freezes on one frame, and the game sound drops out until it moves again.
        const same = "aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo";
        graph = `[0:v:0]fps=30,format=yuv420p,${picture},loop=loop=${HOLD * 30}:size=1:start=${spot.frame},setpts=N/30/TB[p];movie=${ring}[ring];`
          + `[p][ring]overlay=x=${Math.round(spot.x - r)}:y=${Math.round(spot.y - r)}:eof_action=repeat:enable='between(n,${spot.frame},${spot.frame + HOLD * 30})',format=yuv420p${text},${tail};`
          + `[${sound}]aresample=async=1:first_pts=0,${same},apad,atrim=0:${film.toFixed(3)},asplit[a0][a1];[a0]atrim=0:${at},afade=t=out:st=${Math.max(0, spot.frame / 30 - 0.04).toFixed(3)}:d=0.04[b];`
          + `anullsrc=r=48000:cl=stereo,${same},atrim=0:${HOLD}[q];[a1]atrim=${at},asetpts=PTS-STARTPTS,afade=t=in:d=0.04[e];[b][q][e]concat=n=3:v=0:a=1,apad,${fades}[a]`;
      }
      await ffmpeg(["-ss", c.start.toFixed(3), "-t", film.toFixed(3), "-i", path.join(dirs.games, c.file),
        ...(c.has_audio ? [] : ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]),
        "-filter_complex", graph, "-map", "[v]", "-map", "[a]", "-t", len.toFixed(3),
        ...enc, `clip${i}.mov`], { cwd: dir });
      run("UPDATE reels SET progress=? WHERE id=?", ++done / (clips.length + 1), id);
    };
    // Two cuts at once: x264 already uses several cores per cut.
    let next = 0;
    await Promise.all([0, 1].map(async () => { while (next < clips.length) { const i = next++; await cut(clips[i], i); } }));

    if (outro) {
      const link = pageLink(player.slug), facts = [player.grad_year && `Class of ${player.grad_year}`, player.position].filter(Boolean).join("  ·  ");
      if (tall) {
        const name = player.name.toUpperCase();
        await card("outro", outro, [edge, bar(850, 18, 0.3)], [
          { text: name, size: fit(name, 230, wide), x: slide(0), y: "800-text_h" },
          { text: facts, size: fit(facts, 84, wide), x: slide(0.05), y: 915, color: "0xd4d4d8", bold: false },
          ...(link ? [{ text: "Recruiting page", size: 56, x: slide(0.1), y: 1075, color: "0xa78bfa" },
            { text: link[0], size: fit(link[0], 76, wide), x: slide(0.1), y: 1145 }, { text: link[1], size: fit(link[1], 76, wide), x: slide(0.1), y: 1235 }] : []),
          { text: "TAPD", size: 110, x: slide(0.15), y: 1430 },
        ], joins(outro, true, false));
      } else {
        const name = `#${player.jersey} ${player.name}`.toUpperCase(), x = String(left), page = link?.join("") ?? "";
        const reach = player.email || player.phone, coach = [player.hs_coach || player.aau_coach, player.hs_coach ? player.hs_coach_contact : player.aau_coach_contact].filter(Boolean).join("  ·  ");
        const lines = [page && ["Recruiting page", page], reach && ["Contact", reach], coach && ["Coach", coach]].filter((l) => !!l);
        await card("outro", outro, [edge, bar(H * 0.375, H * 0.009)], [
          { text: name, size: fit(name, 120 * u, wide), x, y: `${Math.round(H * 0.25)}-text_h` },
          { text: [facts, team.name].filter(Boolean).join("  ·  "), size: fit(`${facts}  ·  ${team.name}`, 52 * u, wide), x, y: Math.round(H * 0.29), color: "0xd4d4d8", bold: false },
          ...lines.flatMap(([what, value], i) => { const y = Math.round(H * (0.43 + i * 0.08)); return [
            { text: what, size: 40 * u, x, y, color: "0xa78bfa", bold: false }, { text: value, size: fit(value, 46 * u, W * 0.62), x: String(left + Math.round(W * 0.17)), y }]; }),
          { text: "TAPD", size: 44 * u, x: `w-text_w-${Math.round(W * 0.05)}`, y: Math.round(H * 0.08), color: "white@0.5" },
        ], joins(outro, true, false));
      }
    }

    const parts = [...(intro ? ["intro.mov"] : []), ...clips.map((_, i) => `clip${i}.mov`), ...(outro ? ["outro.mov"] : [])];
    await fsp.writeFile(path.join(dir, "list.txt"), parts.map((p) => `file '${p}'`).join("\n"));
    const file = `${id}.mp4`, total = intro + clips.reduce((n, c) => n + runs(c), 0) + outro, m = look.music;
    let sound = ["-map", "0:v:0", "-map", "0:a:0"], song: string[] = [];
    if (m) {
      // As plain sound, a track repeats exactly on its last sample, however short it is.
      const from = m.track === "song" ? reelSong(id) : beatFile(m.track);
      if (!from) throw new Error("That beat isn't here any more. Pick another one.");
      await ffmpeg(["-i", from, "-map", "0:a:0", "-t", total.toFixed(3), "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", "song.wav"], { cwd: dir });
      song = ["-stream_loop", "-1", "-i", "song.wav"];
      const under = GAME_LEVEL[m.game], beat = `[1:a:0]atrim=0:${total.toFixed(3)},volume=${(m.volume / 100).toFixed(2)},afade=t=in:d=1,afade=t=out:st=${(total - 1.5).toFixed(3)}:d=1.5`;
      sound = ["-filter_complex", under ? `${beat}[m];[0:a:0]volume=${under}[g];[g][m]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.89:level=disabled[a]` : `${beat}[a]`, "-map", "0:v:0", "-map", "[a]", "-t", total.toFixed(3)];
    }
    await ffmpeg(["-f", "concat", "-safe", "0", "-i", "list.txt", ...song, ...sound, "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
      "-movflags", "+faststart", "out.mp4"], { cwd: dir });
    const p = await probe(path.join(dir, "out.mp4"));
    await fsp.rename(path.join(dir, "out.mp4"), path.join(dirs.reels, file));
    await ffmpeg(["-ss", String(intro + Math.min(span(clips[0]) - 0.2, Math.max(0.2, (moment(clips[0]) - clips[0].start) * 0.8))), "-i", path.join(dirs.reels, file), "-frames:v", "1", "-update", "1",
      "-vf", `scale=${tall ? 640 : 1280}:-2`, path.join(dirs.reels, `${id}.jpg`)]);
    let at = intro;
    run("DELETE FROM reel_clips WHERE reel_id=?", id);
    clips.forEach((c, i) => {
      run("INSERT INTO reel_clips (reel_id,idx,type,title,t,at) VALUES (?,?,?,?,?,?)", id, i, c.type, c.title, moment(c), at);
      at += runs(c);
    });
    run("UPDATE reels SET status='ready', progress=1, file=?, duration=? WHERE id=?", file, p.duration, id);
    void reelReady(id);
  } catch (e) {
    run("UPDATE reels SET status='failed', error=? WHERE id=?", (e as Error).message, id);
  } finally {
    run("DELETE FROM reel_jobs WHERE reel_id=?", id);
    await fsp.rm(reelSong(id), { force: true });
    await fsp.rm(dir, { recursive: true, force: true });
  }
}
