import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Logo, Mark } from "@/components/logo";
import { PublicReel } from "@/components/public-reel";
import { all, one } from "@/lib/db";
import { PLAY_TYPES, type Player, type Reel, type Team } from "@/lib/types";

export const dynamic = "force-dynamic";

const find = (slug: string) => one<Player>("SELECT * FROM players WHERE slug=?", slug);

export async function generateMetadata({ params }: PageProps<"/p/[slug]">): Promise<Metadata> {
  const p = find((await params).slug);
  // Players are usually minors: the page is for people with the link, not for search engines.
  return { title: p ? `${p.name} #${p.jersey}` : "Player", robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function RecruitingPage({ params, searchParams }: PageProps<"/p/[slug]">) {
  const p = find((await params).slug);
  if (!p) notFound();
  const q = await searchParams;
  const team = one<Team>("SELECT * FROM teams WHERE id=?", p.team_id)!;
  const reel = one<Reel>("SELECT * FROM reels WHERE player_id=? AND kind='coach' AND status='ready' ORDER BY created_at DESC", p.id);
  const counts = all<{ type: string; n: number }>("SELECT type, count(*) n FROM tags WHERE player_id=? GROUP BY type", p.id);
  const games = one<{ n: number }>("SELECT count(DISTINCT game_id) n FROM tags WHERE player_id=?", p.id)!.n;
  const views = one<{ n: number }>("SELECT count(*) n FROM views WHERE player_id=?", p.id)!.n;
  const facts = [["Position", p.position], ["Height", p.height], ["Class of", p.grad_year], ["GPA", p.gpa?.toFixed(2)], ["Hometown", [p.city, p.state].filter(Boolean).join(", ")]].filter(([, v]) => v);
  const plays = PLAY_TYPES.filter((t) => t.id !== "turnover").map((t) => ({ ...t, n: counts.find((c) => c.type === t.id)?.n ?? 0 })).filter((t) => t.n).sort((a, b) => b.n - a.n);
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <header className="flex h-14 items-center justify-between gap-4"><Logo /><span className="truncate text-sm text-dim">{[team.name, team.season].filter(Boolean).join(", ")}</span></header>
      <main>
        <div className="flex flex-col border-t border-line pt-8 pb-8 sm:flex-row sm:items-end sm:gap-10">
          <span className="num text-[clamp(10rem,30vw,20rem)] leading-[0.74] text-accent" aria-label={`Number ${p.jersey}`}>{p.jersey}</span>
          <h1 className="mt-8 min-w-0 font-display text-[clamp(3rem,9vw,6.5rem)] leading-[0.86] font-bold break-words uppercase">{p.name}</h1>
        </div>
        {!!facts.length && <dl className="flex flex-wrap gap-px border-y border-line bg-line">
          {facts.map(([k, v]) => <div key={k as string} className="grow basis-[calc(50%-1px)] bg-ink py-5 pr-4 even:pl-4 sm:basis-0 sm:px-5 sm:first:pl-0"><dt className="text-sm text-dim">{k}</dt><dd className="num text-3xl whitespace-nowrap sm:text-4xl">{v}</dd></div>)}
        </dl>}
        <section className="my-8 overflow-hidden rounded-md border border-line bg-black" aria-label="Coach reel">
          <PublicReel playerId={p.id} reelId={reel?.id ?? null} preview={"preview" in q} campaign={typeof q.c === "string" ? q.c : undefined} />
        </section>
        <div className="grid gap-10 pb-16 lg:grid-cols-2">
          {!!plays.length && <section><h2 className="h2 mb-5">Tagged plays, {games} {games === 1 ? "game" : "games"}</h2>
            <ul className="grid gap-3">{plays.map((t) => <li key={t.id} className="grid grid-cols-[5.5rem_1fr_2rem] items-center gap-3"><span className="font-semibold">{t.label}</span>
              <span className="h-2.5 bg-raise"><span className="block h-full" style={{ width: `${(t.n / plays[0].n) * 100}%`, background: t.color }} /></span><span className="num text-right text-2xl leading-none">{t.n}</span></li>)}</ul></section>}
          {p.bio && <section><h2 className="h2 mb-5">About</h2><p className="max-w-prose text-lg whitespace-pre-line">{p.bio}</p></section>}
        </div>
      </main>
      <footer className="flex items-center justify-between border-t border-line py-6 text-sm text-dim"><Link href="/" className="flex items-center gap-2 hover:text-chalk"><Mark className="size-4" />Made with Tapd</Link><span className="tabular-nums">{views} {views === 1 ? "view" : "views"}</span></footer>
    </div>
  );
}
