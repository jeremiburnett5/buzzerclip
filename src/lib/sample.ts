import "server-only";
import { all, one } from "./db";
import { matchPrograms, mixDivisions } from "./match";
import type { Game, Player, Program, Reel, ReelClip, Tag } from "./types";

/** The made-up player the home page shows off. Only ever the demo team, never a real player. */
export function sample() {
  const player = one<Player>("SELECT * FROM players WHERE team_id='demo-team' AND jersey='3'");
  const reel = (kind: string) => player && one<Reel>("SELECT * FROM reels WHERE player_id=? AND kind=? AND status='ready' ORDER BY created_at DESC", player.id, kind);
  const coach = reel("coach");
  const game = player && one<Game>("SELECT * FROM games WHERE team_id='demo-team' AND status='ready' ORDER BY created_at DESC");
  const looks = { height: `6'2"`, position: "PG", gpa: 3.6, state: "VA", squad: "men" as const };
  const matches = matchPrograms(player ?? looks, all<Program>("SELECT * FROM programs"));
  return {
    player, coach, social: reel("social"), game,
    clips: coach ? all<ReelClip>("SELECT * FROM reel_clips WHERE reel_id=? ORDER BY idx", coach.id) : [],
    tags: game ? all<Tag & { jersey: string | null }>("SELECT t.*, p.jersey FROM tags t LEFT JOIN players p ON p.id=t.player_id WHERE game_id=? ORDER BY t", game.id) : [],
    top: mixDivisions(matches).slice(0, 5), strong: matches.filter((m) => m.score >= STRONG).length,
  };
}
/** Scores from here up count as a strong match. */
export const STRONG = 85;
