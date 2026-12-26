import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { CopyLink } from "@/components/copy-link";
import { PhotoSlot } from "@/components/forms";
import { Logo, Mark } from "@/components/logo";
import { PublicReel } from "@/components/public-reel";
import { all, one } from "@/lib/db";
import { PLAY_TYPES, type Player, type Reel, type ReelClip, type Team } from "@/lib/types";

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
  const clips = reel ? all<ReelClip>("SELECT * FROM reel_clips WHERE reel_id=? ORDER BY idx", reel.id) : [];
  const facts = [["Position", p.position], ["Height", p.height], ["Class of", p.grad_year], ["GPA", p.gpa?.toFixed(2)], ["Hometown", [p.city, p.state].filter(Boolean).join(", ")]].filter(([, v]) => v);
  const plays = PLAY_TYPES.filter((t) => t.id !== "turnover").map((t) => ({ ...t, n: counts.find((c) => c.type === t.id)?.n ?? 0 })).filter((t) => t.n).sort((a, b) => b.n - a.n);
  const contact = [
    p.email && ["Email", p.email, `mailto:${p.email}`], p.phone && ["Phone", p.phone, `tel:${p.phone.replace(/[^\d+]/g, "")}`],
    p.instagram && ["Instagram", `@${p.instagram}`, `https://www.instagram.com/${p.instagram}/`], p.tiktok && ["TikTok", `@${p.tiktok}`, `https://www.tiktok.com/@${p.tiktok}`],
  ].filter((x) => !!x);
  const coaches = [["High school coach", p.hs_coach, p.hs_coach_contact], ["AAU coach", p.aau_coach, p.aau_coach_contact]].filter(([, name, how]) => name || how);
  // The demo's players are made up, and their social handles belong to nobody.
  const fake = p.team_id === "demo-team";
  const two = !!p.photo || "preview" in q;
  return (
    <>
      <div className="glow" style={{ "--gx": "20%", "--gy": "30%" } as React.CSSProperties}>
        <header className="wrap flex h-16 items-center justify-between gap-4"><Logo />{fake && <span className="text-sm text-dim">Sample player</span>}</header>
        {"preview" in q && <div className="wrap pt-4"><p className="rounded-lg border border-accent-hi/40 bg-accent/10 px-4 py-3 text-chalk/90"><b className="font-semibold text-chalk">Your recruiting page is live.</b> Put this link in your IG &amp; TikTok bio and send it to coaches tonight.</p></div>}
        <div className="wrap flex flex-col gap-8 pt-8 pb-12 sm:flex-row sm:items-center sm:gap-12 lg:pt-12 lg:pb-16">
          <div className="flex shrink-0 gap-3 sm:gap-4">
            <Avatar player={{ ...p, photo: 0 }} className={two ? "size-36 rounded-2xl text-[7.5rem] sm:size-44 sm:text-[9.5rem] xl:size-60 xl:text-[13rem]" : "size-40 rounded-2xl text-[8.5rem] sm:size-56 sm:text-[12rem] lg:size-72 lg:text-[15.5rem]"} />
            {p.photo ? <Avatar player={p} className="size-36 rounded-2xl sm:size-44 xl:size-60" /> : two && <PhotoSlot id={p.id} className="size-36 rounded-2xl sm:size-44 xl:size-60" />}
          </div>
          <div className="min-w-0">
            <p className="text-lg text-dim">{[team.name, team.season].filter(Boolean).join(", ")}</p>
            <h1 className="display mt-3 text-[clamp(3.75rem,9.5vw,8.5rem)] break-words">{p.name}</h1>
            <div className="mt-7 flex flex-wrap gap-3">
              {reel && <a className="btn btn-go btn-lg max-sm:grow max-sm:px-4 max-sm:text-base" href={`/media/reel/${reel.id}?download`}>Download Reel</a>}
              <CopyLink path={`/p/${p.slug}`} className="btn-lg max-sm:grow max-sm:px-4 max-sm:text-base">Copy Profile Link</CopyLink>
            </div>
          </div>
        </div>
        {!!facts.length && <dl className="wrap grid grid-cols-2 gap-x-6 gap-y-7 pb-16 sm:flex sm:flex-wrap sm:gap-x-16">
          {facts.map(([k, v]) => <div key={k as string} className={k === "Hometown" ? "col-span-2" : ""}><dt className="text-dim">{k}</dt><dd className={`mt-1 leading-none ${k === "Position" || k === "Hometown" ? "num text-4xl sm:text-5xl" : "stat text-3xl leading-9 sm:text-4xl sm:leading-12"}`}>{v}</dd></div>)}
        </dl>}
      </div>
      <main>
        <section className="bg-band" aria-label="Coach reel"><div className="wrap py-12 lg:py-20">
          <PublicReel playerId={p.id} reelId={reel?.id ?? null} clips={clips} preview={"preview" in q} campaign={typeof q.c === "string" ? q.c : undefined} />
        </div></section>
        {(!!plays.length || !!p.bio) && <section className="wrap grid gap-16 py-20 lg:grid-cols-2 lg:gap-20 lg:py-24">
          {p.bio && <div><h2 className="display text-4xl sm:text-5xl">About</h2><p className="mt-6 max-w-prose text-xl leading-relaxed whitespace-pre-line text-chalk/85">{p.bio}</p></div>}
          {!!plays.length && <div><h2 className="display text-4xl sm:text-5xl">Season so far</h2>
            <p className="mt-3 text-dim">Plays tagged from {games} {games === 1 ? "game" : "games"}</p>
            <dl className="mt-7 grid grid-cols-3 gap-x-6 gap-y-7 sm:grid-cols-4">{plays.map((t) => <div key={t.id}><dd className="num text-5xl leading-none">{t.n}</dd><dt className="mt-2 flex items-center gap-2 text-dim"><span className="h-3 w-1 rounded-sm" style={{ background: t.color }} />{t.label}</dt></div>)}</dl></div>}
        </section>}
        {(!!contact.length || !!coaches.length) && <section className="bg-band"><div className="wrap grid gap-16 py-20 lg:grid-cols-2 lg:gap-20 lg:py-24">
          {!!contact.length && <div><h2 className="display text-4xl sm:text-5xl">Contact</h2>
            <dl className="mt-7 grid gap-5">{contact.map(([k, v, href]) => <div key={k}><dt className="text-dim">{k}</dt><dd className="mt-0.5 text-xl font-semibold break-words">
              {fake && href.startsWith("https") ? v : <a className="hover:text-accent-hi hover:underline" href={href} {...(href.startsWith("https") && { target: "_blank", rel: "noreferrer" })}>{v}</a>}</dd></div>)}</dl></div>}
          {!!coaches.length && <div><h2 className="display text-4xl sm:text-5xl">Coach references</h2>
            <dl className="mt-7 grid gap-5">{coaches.map(([k, name, how]) => <div key={k}><dt className="text-dim">{k}</dt><dd className="mt-0.5 text-xl font-semibold break-words">{name}{how && <span className="block text-lg font-normal text-chalk/85">{how}</span>}</dd></div>)}</dl></div>}
        </div></section>}
      </main>
      <footer className="wrap py-10 text-dim"><Link href="/" className="inline-flex items-center gap-2 hover:text-chalk"><Mark className="size-4" />Made with Tapd</Link></footer>
    </>
  );
}
