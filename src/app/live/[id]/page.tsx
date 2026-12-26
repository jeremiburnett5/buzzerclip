import { notFound, redirect } from "next/navigation";
import { Sideline } from "@/components/sideline";
import { view } from "@/lib/access";
import { all, one } from "@/lib/db";
import type { Game, Player } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sideline" };

export default async function LivePage({ params, searchParams }: PageProps<"/live/[id]">) {
  const { id } = await params;
  await view("game", id, `/live/${id}`, "write");
  const g = one<Game>("SELECT * FROM games WHERE id=?", id);
  if (!g) notFound();
  if (g.status !== "recording") redirect(`/games/${id}`);
  // Reopening the camera carries on after what was already saved.
  const last = one<{ idx: number; started: number }>("SELECT max(idx) idx, max(started) started FROM segments WHERE game_id=?", id)!;
  const { player } = await searchParams;
  return <Sideline game={g} player={typeof player === "string" ? player : null} players={all<Player>("SELECT * FROM players WHERE team_id=? ORDER BY CAST(jersey AS INTEGER)", g.team_id)}
    from={last.idx == null ? { idx: 0, at: 0 } : { idx: last.idx + 1, at: last.started + 60 }} />;
}
