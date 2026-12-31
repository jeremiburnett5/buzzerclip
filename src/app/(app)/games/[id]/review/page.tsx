import Link from "next/link";
import { redirect } from "next/navigation";
import { Review } from "@/components/review";
import { view } from "@/lib/access";
import { gameCost } from "@/lib/autoclip";
import { all, one } from "@/lib/db";
import { candidates } from "@/lib/review";
import type { Game, Player } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Review plays" };

export default async function ReviewPage({ params, searchParams }: PageProps<"/games/[id]/review">) {
  const { id } = await params, { player } = await searchParams, back = `/games/${id}${typeof player === "string" ? `?player=${encodeURIComponent(player)}` : ""}`;
  await view("game", id, `/games/${id}/review`, "write");
  const game = one<Game>("SELECT * FROM games WHERE id=?", id)!, ran = one<{ stopped: string }>("SELECT stopped FROM ai_runs WHERE game_id=?", id);
  // Still working, or scouting film, which is sorted into albums instead.
  if (game.ai_status === "running" || game.status !== "ready") redirect(back);
  if (game.clip_mode === "scout" && game.opponent_id) redirect(`/scouting/${game.opponent_id}`);
  return (<>
    <Link href={back} className="text-sm text-dim hover:text-chalk hover:underline">Back to the Film Room</Link>
    <h1 className="h1 mt-1 break-words">Review {game.title}</h1>
    <Review game={game} initial={candidates(id)} stopped={ran?.stopped ?? ""} players={all<Player>("SELECT * FROM players WHERE team_id=? ORDER BY CAST(jersey AS INTEGER)", game.team_id)} />
    {process.env.NODE_ENV === "development" && <p className="mt-6 text-sm text-dim">AI cost: ${gameCost(id).toFixed(3)}. Only shown in development.</p>}
  </>);
}
