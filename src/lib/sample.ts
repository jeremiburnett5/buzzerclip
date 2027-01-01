import "server-only";
import type { AlbumClip } from "./albums";
import { one } from "./db";
import { centralPlays } from "./sample-film";
import { AUTO, topPlayers } from "./scouting";
import { trySample } from "./sample-install";
import type { Game, Player } from "./types";

/** The made-up player the site shows off, and the sample game. Only ever the sample team, never a real player. */
export function sample() {
  trySample();
  const player = one<Player>("SELECT * FROM players WHERE team_id='demo-team' AND jersey='3'");
  const game = player && one<Game>("SELECT * FROM games WHERE id='sample-game' AND status='ready'");
  return {
    player, game, reel: player && one<{ id: string }>("SELECT id FROM reels WHERE player_id=? AND kind='social' AND status='ready' ORDER BY created_at DESC", player.id)?.id,
    looks: player ?? { height: `5'9"`, position: "PG", gpa: 3.8 },
  };
}

/** The sample game sorted the way an opponent's film is, as the scouting page would show it. */
export function sampleAlbums(s: ReturnType<typeof sample>): AlbumClip[] {
  return centralPlays().map((p, i) => ({ id: `sample-${i}`, opponent_id: "sample", game_id: s.game?.id ?? "", t: p.t, start: p.start, end: p.end, labels: p.labels, shot: p.shot, turnover: p.turnover,
    result: "", jersey: p.jersey, confidence: 1, note: "", private_note: "", starred: 0, unsure: 0, source: "ai", tag_id: null, title: "Sample game", date: "", length: s.game?.duration ?? 92 }));
}

export type Tile = { id: string; name: string; n: number; what: string };
/** The four albums coaches ask for first, with how much is in each. */
export function albumTiles(clips: AlbumClip[]): Tile[] {
  return AUTO.filter((a) => ["scoring", "turnover", "fastbreak", "top"].includes(a.id)).sort((a, b) => Number(a.id === "top") - Number(b.id === "top")).flatMap((a) => {
    const n = a.label ? clips.filter((c) => c.labels.includes(a.label)).length : topPlayers(clips).players.length;
    return n ? [{ id: a.id, name: a.name, n, what: a.label ? "clip" : "player" }] : [];
  });
}
