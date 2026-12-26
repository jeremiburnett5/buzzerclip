import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/forms";
import { Dots } from "@/components/icons";
import { Workspace } from "@/components/workspace";
import { aiEnabled, aiFrames } from "@/lib/ai";
import { all, one } from "@/lib/db";
import type { Game, Player, Tag, Team } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function GamePage({ params, searchParams }: PageProps<"/games/[id]">) {
  const { id } = await params;
  const game = one<Game>("SELECT * FROM games WHERE id=?", id);
  if (!game) notFound();
  const team = one<Team>("SELECT * FROM teams WHERE id=?", game.team_id)!;
  const players = all<Player>("SELECT * FROM players WHERE team_id=? ORDER BY CAST(jersey AS INTEGER)", team.id);
  const { player } = await searchParams;
  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-3 sm:mb-4">
        <div className="min-w-0"><Link href={`/teams/${team.id}`} className="text-sm text-dim hover:text-chalk hover:underline">{team.name}</Link>
          <h1 className="truncate text-xl leading-tight font-bold tracking-[-0.02em] sm:text-2xl">{game.title}</h1></div>
        <details className="relative shrink-0"><summary className="btn btn-sm list-none" aria-label="More game options"><Dots /></summary>
          <div className="panel absolute right-0 z-10 mt-1 bg-raise p-2"><DeleteButton url={`/api/games/${id}`} what="game and plays" to={`/teams/${team.id}`} /></div></details>
      </div>
      <Workspace initial={game} initialTags={all<Tag>("SELECT * FROM tags WHERE game_id=? ORDER BY t", id)} players={players}
        player={(players.find((p) => p.id === player) ?? (players.length === 1 ? players[0] : undefined))?.id} ai={aiEnabled() ? aiFrames(game.duration) : null} />
    </>
  );
}
