import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/forms";
import { Workspace } from "@/components/workspace";
import type { Find } from "@/components/find-plays";
import { autoclipOn, blockedGame, finding, gameCost } from "@/lib/autoclip";
import { albumChoices } from "@/lib/albums";
import { opponentsOf } from "@/lib/target";
import { SampleNote } from "@/components/account";
import { view } from "@/lib/access";
import { all, one } from "@/lib/db";
import type { Game, Player, Tag, Team } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function GamePage({ params, searchParams }: PageProps<"/games/[id]">) {
  const { id } = await params, { sample, user } = await view("game", id, `/games/${id}`);
  const game = one<Game>("SELECT * FROM games WHERE id=?", id);
  if (!game) notFound();
  const team = one<Team>("SELECT * FROM teams WHERE id=?", game.team_id)!;
  const players = all<Player>("SELECT * FROM players WHERE team_id=? ORDER BY CAST(jersey AS INTEGER)", team.id);
  const { player } = await searchParams;
  const solo = players.find((p) => p.id === player) ?? (players.length === 1 ? players[0] : undefined);
  // A coach can scout from any game. Someone here for one player only looks for that player.
  const scouts = game.clip_mode === "scout" || (user?.role === "coach" ? !player : !solo);
  const why = user && !sample && autoclipOn() ? blockedGame(id) : null;
  // A reason that ends in "first" is something the form asks for, so it isn't shown as a dead end.
  const find: Find | null = user && !sample && autoclipOn() ? { auto: finding(team.sport, user), opponents: scouts ? opponentsOf(user.id) : null, jersey: solo?.jersey ?? "", blocked: why && !/ first\.$/.test(why) ? why : null,
    ...(process.env.NODE_ENV === "development" && { cost: `AI cost so far: $${gameCost(id).toFixed(3)} (only shown in development)` }) } : null;
  return (<>
      {sample && <SampleNote />}
      <Workspace sample={sample} heading={<><Link href={`/teams/${team.id}`} className="-mt-3 -mb-1 flex min-h-11 w-fit items-end text-sm text-dim hover:text-chalk hover:underline">{team.name}</Link>
          <h1 className="truncate text-xl leading-tight font-bold tracking-[-0.02em] sm:text-2xl">{game.title}</h1></>}
        menu={sample ? null : <DeleteButton url={`/api/games/${id}`} what="game and plays" to={`/teams/${team.id}`} />}
        initial={game} initialTags={all<Tag>("SELECT * FROM tags WHERE game_id=? ORDER BY t", id)} players={players}
        player={solo?.id} find={find} albums={user && !sample && scouts ? albumChoices(user.id, game.opponent_id) : null} />
  </>);
}
