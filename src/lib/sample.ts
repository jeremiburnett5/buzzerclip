import "server-only";
import type { AlbumClip } from "./albums";
import { all, one } from "./db";
import { matchPrograms, mixDivisions } from "./match";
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

/** Plays for the albums preview where the sample game isn't set up: seconds, play, jersey. */
const PLAYS = [[12, "three", "3"], [30, "finish", "11"], [48, "three", "5"], [59, "turnover", "11"], [73, "steal", "3"], [77, "finish", "3"], [88, "three", "23"], [116, "finish", "5"], [136, "steal", "11"], [141, "finish", "11"], [183, "turnover", "5"], [192, "three", "3"]] as const;

/** The sample game sorted the way an opponent's film is. A basket right after a steal counts as a fast break. */
export function sampleAlbums(s: ReturnType<typeof sample>): AlbumClip[] {
  const plays = s.game ? s.tags.map((x) => ({ t: x.t, type: x.type as string, jersey: x.jersey ?? "", start: x.start, end: x.end })) : PLAYS.map(([t, type, jersey]) => ({ t, type: type as string, jersey: jersey as string, start: t - 4, end: t + 3 }));
  return plays.flatMap((x, i): AlbumClip[] => {
    const basket = ["three", "finish", "big"].includes(x.type), quick = basket && plays.some((y) => y.type === "steal" && x.t > y.t && x.t - y.t <= 8);
    const labels: ScoutLabel[] = basket ? quick ? ["scoring", "fastbreak"] : ["scoring"] : x.type === "turnover" ? ["turnover"] : [];
    return labels.length ? [{ id: `sample-${i}`, opponent_id: "sample", game_id: s.game?.id ?? "", t: x.t, start: x.start, end: x.end, labels, shot: basket ? (x.type === "three" ? "three" : "rim") : "", turnover: basket ? "" : i % 2 ? "bad pass" : "lost ball", result: quick ? "made" : "",
      jersey: x.jersey, confidence: 1, note: "", private_note: "", starred: 0, unsure: 0, source: "ai", tag_id: null, title: "Sample game", date: "", length: s.game?.duration ?? 240 }] : [];
  });
}
