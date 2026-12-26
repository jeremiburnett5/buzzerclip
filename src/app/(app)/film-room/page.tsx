import { redirect } from "next/navigation";
import { one } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Opens the game worked on last: the newest tag wins, then the newest upload. */
export default function FilmRoom() {
  const game = one<{ id: string; team_id: string }>(`SELECT g.id, g.team_id FROM games g WHERE g.status='ready'
    ORDER BY max(g.created_at, coalesce((SELECT max(created_at) FROM tags WHERE game_id=g.id), '')) DESC, g.rowid DESC LIMIT 1`);
  if (!game) redirect("/dashboard");
  // On a team of one, the film room opens as that player.
  const solo = one<{ id: string; n: number }>("SELECT min(id) id, count(*) n FROM players WHERE team_id=?", game.team_id)!;
  redirect(`/games/${game.id}${solo.n === 1 ? `?player=${solo.id}` : ""}`);
}
