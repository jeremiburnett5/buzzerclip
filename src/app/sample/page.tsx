import { notFound, redirect } from "next/navigation";
import { one } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Public sample recruiting page. No sign-in. */
export default function SamplePage() {
  const player = one<{ slug: string }>("SELECT slug FROM players WHERE team_id='demo-team' AND jersey='3'");
  if (!player) notFound();
  redirect(`/p/${player.slug}?preview=1`);
}
