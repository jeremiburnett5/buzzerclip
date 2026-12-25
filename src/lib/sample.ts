import "server-only";
import { all, one } from "./db";
import { matchPrograms, mixDivisions } from "./match";
import type { Game, Player, Program, Tag } from "./types";

/** The made-up player the home page shows off. Only ever the demo team, never a real player. */
export function sample() {
  const player = one<Player>("SELECT * FROM players WHERE team_id='demo-team' AND jersey='3'");
  const game = player && one<Game>("SELECT * FROM games WHERE team_id='demo-team' AND status='ready' ORDER BY created_at DESC");
  const looks = { height: `6'2"`, position: "PG", gpa: 3.8, state: "VA", squad: "men" as const };
  const matches = matchPrograms(player ?? looks, all<Program>("SELECT * FROM programs"));
  return {
    player, game, looks: player ?? looks,
    tags: game ? all<Tag & { jersey: string | null }>("SELECT t.*, p.jersey FROM tags t LEFT JOIN players p ON p.id=t.player_id WHERE game_id=? ORDER BY t", game.id) : [],
    top: mixDivisions(matches).slice(0, 5),
  };
}
