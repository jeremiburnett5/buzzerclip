import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicReel } from "@/components/public-reel";
import { all, one } from "@/lib/db";
import { PLAY_TYPES, type Player, type Reel, type Team } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/player/[id]">): Promise<Metadata> {
  const p = one<Player>("SELECT * FROM players WHERE id=?", (await params).id);
  // Players are usually minors: the page is for people with the link, not for search engines.
  return { title: p ? `${p.name} #${p.jersey}` : "Player", robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function PlayerPage({ params, searchParams }: PageProps<"/player/[id]">) {
  const { id } = await params;
  const p = one<Player>("SELECT * FROM players WHERE id=?", id);
  if (!p) notFound();
  const team = one<Team>("SELECT * FROM teams WHERE id=?", p.team_id)!;
  const reel = one<Reel>("SELECT * FROM reels WHERE player_id=? AND kind='coach' AND status='ready' ORDER BY created_at DESC", id);
  const counts = all<{ type: string; n: number }>("SELECT type, count(*) n FROM tags WHERE player_id=? GROUP BY type", id);
  const games = one<{ n: number }>("SELECT count(DISTINCT game_id) n FROM tags WHERE player_id=?", id)!.n;
  const views = one<{ n: number }>("SELECT count(*) n FROM views WHERE player_id=?", id)!.n;
  const facts = [["Position", p.position], ["Class of", p.grad_year], ["Height", p.height], ["GPA", p.gpa?.toFixed(2)]].filter(([, v]) => v);
  const plays = PLAY_TYPES.filter((t) => t.id !== "turnover").map((t) => ({ ...t, n: counts.find((c) => c.type === t.id)?.n ?? 0 })).filter((t) => t.n);
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-8 flex items-center gap-5 sm:gap-8">
        <span className="num text-7xl leading-none text-buzz sm:text-9xl">{p.jersey}</span>
        <div className="min-w-0"><h1 className="font-display text-4xl leading-none font-bold break-words sm:text-6xl">{p.name}</h1>
          <p className="mt-2 text-dim sm:text-lg">{[team.name, team.sport, team.season].filter(Boolean).join(", ")}</p></div>
      </header>
      <PublicReel playerId={id} reelId={reel?.id ?? null} preview={"preview" in (await searchParams)} />
      <dl className="my-8 grid grid-cols-2 gap-x-6 gap-y-6 border-y border-line py-6 sm:grid-cols-4">
        {facts.map(([k, v]) => <div key={k as string}><dt className="text-sm text-dim">{k}</dt><dd className="num text-3xl">{v}</dd></div>)}
      </dl>
      {p.bio && <p className="mb-8 max-w-prose text-lg whitespace-pre-line">{p.bio}</p>}
      {!!plays.length && <section><h2 className="h2 mb-4">Tagged plays from {games} {games === 1 ? "game" : "games"}</h2>
        <ul className="flex flex-wrap gap-x-10 gap-y-4">{plays.map((t) => <li key={t.id}><span className="num block text-4xl" style={{ color: t.color }}>{t.n}</span><span className="text-dim">{t.label}</span></li>)}</ul></section>}
      <footer className="mt-12 flex justify-between text-sm text-dim"><span>Made with BuzzerClip</span><span>{views} {views === 1 ? "view" : "views"}</span></footer>
    </main>
  );
}
