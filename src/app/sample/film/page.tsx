import { notFound, redirect } from "next/navigation";
import { one } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Public sample film room. No sign-in. */
export default function SampleFilmPage() {
  const game = one<{ id: string }>("SELECT id FROM games WHERE team_id='demo-team' AND status='ready' ORDER BY created_at DESC");
  if (!game) notFound();
  redirect(`/games/${game.id}`);
}
