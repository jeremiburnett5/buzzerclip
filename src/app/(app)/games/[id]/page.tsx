import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/forms";
import { Workspace } from "@/components/workspace";
import { aiEnabled, aiFrames } from "@/lib/ai";
import { all, one } from "@/lib/db";
import type { Game, Player, Tag, Team } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function GamePage({ params }: PageProps<"/games/[id]">) {
  const { id } = await params;
  const game = one<Game>("SELECT * FROM games WHERE id=?", id);
  if (!game) notFound();
  const team = one<Team>("SELECT * FROM teams WHERE id=?", game.team_id)!;
  const players = all<Player>("SELECT * FROM players WHERE team_id=? ORDER BY CAST(jersey AS INTEGER)", team.id);
  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0"><Link href={`/teams/${team.id}`} className="text-sm text-dim hover:text-chalk hover:underline">{team.name}</Link>
          <h1 className="h1 mt-1 break-words">{game.title}</h1></div>
        <DeleteButton url={`/api/games/${id}`} what="game and plays" to={`/teams/${team.id}`} />
      </div>
      <Workspace initial={game} initialTags={all<Tag>("SELECT * FROM tags WHERE game_id=? ORDER BY t", id)} players={players}
        ai={aiEnabled() ? aiFrames(game.duration) : null} />
    </>
  );
}
