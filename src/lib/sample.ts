import "server-only";
import type { AlbumClip } from "./albums";
import { all, one } from "./db";
import { matchPrograms, mixDivisions } from "./match";
import { centralPlays, FILM_LENGTH } from "./sample-film";
import type { ScoutLabel } from "./sports";
import type { Game, Player, Program, Tag } from "./types";

/** The made-up player the home page shows off. Only ever the demo team, never a real player. */
export function sample() {
  const player = one<Player>("SELECT * FROM players WHERE team_id='demo-team' AND jersey='3'");
  const game = player && one<Game>("SELECT * FROM games WHERE team_id='demo-team' AND status='ready' ORDER BY created_at DESC");
  const looks = { height: `5'9"`, position: "PG", gpa: 3.8, state: "VA", squad: "women" as const };
  const matches = matchPrograms(player ?? looks, all<Program>("SELECT * FROM programs"));
  return {
    player, game, reel: player && one<{ id: string }>("SELECT id FROM reels WHERE player_id=? AND kind='social' AND status='ready' ORDER BY created_at DESC", player.id)?.id, looks: player ?? looks,
    tags: game ? all<Tag & { jersey: string | null }>("SELECT t.*, p.jersey FROM tags t LEFT JOIN players p ON p.id=t.player_id WHERE game_id=? ORDER BY t", game.id) : [],
    top: mixDivisions(matches).slice(0, 5),
  };
}

/** The made-up opponent's albums. The stock film has its own list. A drawn game is sorted from its tags, and there a basket right after a steal counts as a fast break. */
export function sampleAlbums(s: ReturnType<typeof sample>): AlbumClip[] {
  const base = { opponent_id: "sample", game_id: s.game?.id ?? "", confidence: 1, note: "", private_note: "", starred: 0, unsure: 0, source: "ai" as const, tag_id: null, title: "Sample game", date: "", length: s.game?.duration ?? FILM_LENGTH };
  if (!s.game || Math.abs((s.game.duration ?? 0) - FILM_LENGTH) < 1) return centralPlays().map(({ t, start, end, labels, shot, turnover, jersey }, i) => ({ ...base, id: `sample-${i}`, t, start, end, labels, shot, turnover, jersey, result: "" }));
  const plays = s.tags.map((x) => ({ t: x.t, type: x.type as string, jersey: x.jersey ?? "", start: x.start, end: x.end }));
  return plays.flatMap((x, i): AlbumClip[] => {
    const basket = ["three", "finish", "big"].includes(x.type), quick = basket && plays.some((y) => y.type === "steal" && x.t > y.t && x.t - y.t <= 8);
    const labels: ScoutLabel[] = basket ? quick ? ["scoring", "fastbreak"] : ["scoring"] : x.type === "turnover" ? ["turnover"] : [];
    return labels.length ? [{ ...base, id: `sample-${i}`, t: x.t, start: x.start, end: x.end, labels, shot: basket ? (x.type === "three" ? "three" : "rim") : "", turnover: basket ? "" : i % 2 ? "bad pass" : "lost ball", result: quick ? "made" : "",
      jersey: x.jersey }] : [];
  });
}
