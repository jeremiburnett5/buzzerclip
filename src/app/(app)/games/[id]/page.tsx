import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/forms";
import { Workspace } from "@/components/workspace";
import { aiEnabled, aiFrames } from "@/lib/ai";
import { SampleNote } from "@/components/account";
import { view } from "@/lib/access";
import { all, one } from "@/lib/db";
import type { Game, Player, Tag, Team } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function GamePage({ params, searchParams }: PageProps<"/games/[id]">) {
  const { id } = await params, { sample } = await view("game", id, `/games/${id}`);
  const game = one<Game>("SELECT * FROM games WHERE id=?", id);
  if (!game) notFound();
  const team = one<Team>("SELECT * FROM teams WHERE id=?", game.team_id)!;
  const players = all<Player>("SELECT * FROM players WHERE team_id=? ORDER BY CAST(jersey AS INTEGER)", team.id);
  const { player } = await searchParams;
  return (<>
      {sample && <SampleNote />}
      <Workspace sample={sample} heading={<><Link href={`/teams/${team.id}`} className="text-sm text-dim hover:text-chalk hover:underline">{team.name}</Link>
          <h1 className="truncate text-xl leading-tight font-bold tracking-[-0.02em] sm:text-2xl">{game.title}</h1></>}
        menu={sample ? null : <DeleteButton url={`/api/games/${id}`} what="game and plays" to={`/teams/${team.id}`} />}
        initial={game} initialTags={all<Tag>("SELECT * FROM tags WHERE game_id=? ORDER BY t", id)} players={players}
        player={(players.find((p) => p.id === player) ?? (players.length === 1 ? players[0] : undefined))?.id} ai={aiEnabled() ? aiFrames(game.duration) : null} />
  </>);
}
