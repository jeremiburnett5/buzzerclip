import "server-only";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { dirs, newId, one, run } from "./db";
import { exec, FFMPEG } from "./ffmpeg";
import type { Beat } from "./types";

const DIR = path.join(/* turbopackIgnore: true */ process.cwd(), "public", "audio", "beats");
let list: Beat[] | null = null;
/** The bundled beats, made by scripts/make-beats.mjs. */
export const beats = (): Beat[] => list ??= JSON.parse(fs.readFileSync(path.join(DIR, "manifest.json"), "utf8"));

const songOf = (player: string) => path.join(dirs.songs, `${player}.m4a`);
export const hasMusic = (track: string, player: string) => track === "song" ? !!one("SELECT player_id FROM songs WHERE player_id=?", player) && fs.existsSync(songOf(player)) : beats().some((b) => b.id === track);
export const beatFile = (track: string) => { const b = beats().find((x) => x.id === track); return b ? path.join(DIR, b.file) : null; };

/** Each reel keeps its own copy of an uploaded song, so changing songs never changes a reel that's waiting. */
export const reelSong = (reel: string) => path.join(dirs.tmp, `song-${reel}.m4a`);
export const holdSong = (player: string, reel: string) => fs.copyFileSync(songOf(player), reelSong(reel));

export const SONG_MAX = 40 * 2 ** 20;
/** MP3, WAV, M4A or raw AAC, going by the file's first bytes rather than its name. */
const isSong = (b: Buffer) => b.subarray(0, 3).toString("latin1") === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)
  || (b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WAVE") || b.subarray(4, 8).toString("latin1") === "ftyp";

/** Keeps a player's own song, up to ten minutes of it, in one format every reel can use. */
export async function saveSong(player: string, title: string, bytes: Buffer) {
  const bad = new Error("That file isn't a song we can read. Use an MP3, WAV or M4A.");
  if (!isSong(bytes)) throw bad;
  const raw = path.join(dirs.tmp, `song-${newId()}`), out = `${raw}.m4a`;
  try {
    await fsp.writeFile(raw, bytes);
    await exec(FFMPEG, ["-hide_banner", "-loglevel", "error", "-nostdin", "-y", "-protocol_whitelist", "file", "-format_whitelist", "mp3,wav,mov,aac", "-i", raw,
      "-map", "0:a:0", "-vn", "-sn", "-dn", "-map_metadata", "-1", "-t", "600", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", out]).catch(() => { throw bad; });
    await fsp.rename(out, songOf(player));
    run("INSERT INTO songs (player_id,title) VALUES (?,?) ON CONFLICT(player_id) DO UPDATE SET title=excluded.title", player, title);
  } finally { await fsp.rm(raw, { force: true }); await fsp.rm(out, { force: true }); }
}
