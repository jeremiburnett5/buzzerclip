import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logo } from "@/components/logo";
import { Workspace } from "@/components/workspace";
import { all, one } from "@/lib/db";
import { sharedGame } from "@/lib/share";
import type { Player, Tag, Team } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/share/game/[token]">): Promise<Metadata> {
  // Whoever has the link can watch, so keep it out of search engines and out of other sites' logs.
  return { title: sharedGame((await params).token)?.title ?? "Game film", robots: { index: false, follow: false }, referrer: "no-referrer" };
}

/** The Film Room for people without an account: watch, filter and read the box score. Nothing here can change anything. */
export default async function SharedGamePage({ params }: PageProps<"/share/game/[token]">) {
  const { token } = await params, g = sharedGame(token);
  if (!g) notFound();
  const team = one<Team>("SELECT * FROM teams WHERE id=?", g.team_id)!;
  // Only what the page shows leaves the server. Grades, contacts and the coach's notes stay with the owner.
  const blank = { team_id: "", position: "", grad_year: null, height: "", gpa: null, bio: "", slug: "", city: "", state: "", squad: "men" as const, photo: 0, email: "", phone: "", instagram: "", tiktok: "", hs_coach: "", hs_coach_contact: "", aau_coach: "", aau_coach_contact: "", parent_email: "", adult: 0, parent_ok_at: null, list_ok_at: null, hidden_at: null };
  const players = all<Pick<Player, "id" | "name" | "jersey">>("SELECT id, name, jersey FROM players WHERE team_id=? ORDER BY CAST(jersey AS INTEGER)", team.id).map((p): Player => ({ ...p, ...blank }));
  const tags = all<Tag>("SELECT id, game_id, player_id, type, t, start, end, starred, '' note, source, '' created_at FROM tags WHERE game_id=? ORDER BY t", g.id);
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line"><div className="mx-auto flex h-14 max-w-[1800px] items-center justify-between gap-4 px-4 sm:px-6"><Logo /><span className="text-sm text-dim">View only</span></div></header>
      <main className="mx-auto w-full max-w-[1800px] flex-1 px-4 py-6 sm:px-6 lg:py-4">
        <Workspace sample={false} shared={`/share/game/${token}/video`} initial={{ ...g, ai_status: "idle", ai_message: "", error: null, clip_mode: "", target_jersey: "", target_color: "", opponent_id: null, highlight_player_id: null }} initialTags={tags} players={players} find={null} menu={null}
          heading={<><p className="truncate text-sm text-dim">{team.name}</p><h1 className="truncate text-xl leading-tight font-bold tracking-[-0.02em] sm:text-2xl">{g.title}</h1></>} />
      </main>
    </div>
  );
}
