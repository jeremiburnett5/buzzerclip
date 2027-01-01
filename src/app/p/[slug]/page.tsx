import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { CopyLink } from "@/components/copy-link";
import { PhotoSlot } from "@/components/forms";
import { LegalLinks } from "@/components/legal-links";
import { Logo, Mark } from "@/components/logo";
import { PublicReel, type PublicCut } from "@/components/public-reel";
import { SAMPLE } from "@/lib/access";
import { currentUser } from "@/lib/auth";
import { everPaid } from "@/lib/billing";
import { all, one } from "@/lib/db";
import { trySample } from "@/lib/sample-install";
import { PLAY_TYPES, type Player, type Reel, type ReelClip, type Team } from "@/lib/types";

export const dynamic = "force-dynamic";

const WIDE = "mx-auto w-full max-w-7xl px-5 sm:px-8";
const LINK = "hover:text-accent-hi hover:underline";
const tel = (v: string) => `tel:${v.replace(/[^\d+]/g, "")}`;
/** A coach's contact is one free-text box, so work out whether it's an email or a phone number. */
const reach = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? `mailto:${v.trim()}` : /^[\d\s()+.-]+$/.test(v) && v.replace(/\D/g, "").length >= 7 ? tel(v) : null;

function find(slug: string) {
  // The sample page has to open on any server, even one whose disk was just wiped.
  if (slug === "maya-hill") trySample();
  return one<Player & { userId: string | null }>("SELECT p.*, t.userId FROM players p JOIN teams t ON t.id=p.team_id WHERE slug=?", slug);
}
/** `live` is false until the owner has bought a plan, and while they've taken the page down. Pages from before accounts have no owner and stay up. */
async function access(p: { userId: string | null; hidden_at: string | null }) {
  const user = await currentUser(), mine = !!user && p.userId === user.id;
  return { mine, live: !p.hidden_at && (!p.userId || everPaid(p.userId)) };
}

export async function generateMetadata({ params }: PageProps<"/p/[slug]">): Promise<Metadata> {
  const found = find((await params).slug), seen = found && await access(found), p = seen && (seen.live || seen.mine) ? found : undefined;
  // Players are usually minors: the page is for people with the link, not for search engines.
  return { title: p ? `${p.name} #${p.jersey}` : "Player", robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function RecruitingPage({ params, searchParams }: PageProps<"/p/[slug]">) {
  const p = find((await params).slug);
  if (!p) notFound();
  const { mine, live } = await access(p);
  if (!live && !mine) notFound();
  const q = await searchParams;
  // Links in outreach emails end in ?from=<school>. Ones sent before that used ?c=<email id>.
  const from = q.from ?? q.c;
  const team = one<Team>("SELECT * FROM teams WHERE id=?", p.team_id)!;
  const reels = (["coach", "social"] as const).flatMap((kind): PublicCut[] => {
    const r = one<Reel>("SELECT * FROM reels WHERE player_id=? AND kind=? AND status='ready' ORDER BY created_at DESC", p.id, kind);
    return r ? [{ id: r.id, kind, duration: r.duration, clips: all<ReelClip>("SELECT * FROM reel_clips WHERE reel_id=? ORDER BY idx", r.id) }] : [];
  });
  const counts = all<{ type: string; n: number }>("SELECT type, count(*) n FROM tags WHERE player_id=? GROUP BY type", p.id);
  const games = one<{ n: number }>("SELECT count(DISTINCT game_id) n FROM tags WHERE player_id=? AND type<>'turnover'", p.id)!.n;
  const game = one<{ id: string }>("SELECT g.id FROM games g JOIN tags t ON t.game_id=g.id WHERE t.player_id=? AND g.status='ready' ORDER BY g.created_at DESC", p.id);
  // Turnovers are for the player and their coach, not for this page.
  const plays = PLAY_TYPES.filter((t) => t.id !== "turnover").map((t) => ({ ...t, n: counts.find((c) => c.type === t.id)?.n ?? 0 })).filter((t) => t.n).sort((a, b) => b.n - a.n);
  const total = plays.reduce((n, t) => n + t.n, 0), home = [p.city, p.state].filter(Boolean).join(", ");
  const facts = [["Position", p.position], ["Height", p.height], ["Class", p.grad_year], ["GPA", p.gpa?.toFixed(2)], ["Tagged Plays", total || null], ["Hometown", home]].filter(([, v]) => v);
  const line = [team.name, team.season.replace(/(\d{4})-(\d\d)\b/, "$1–$2"), home, p.grad_year && `Class of ${p.grad_year}`].filter(Boolean).join(" · ");
  const contact = [
    p.email && ["Email", p.email, `mailto:${p.email}`], p.phone && ["Phone", p.phone, tel(p.phone)],
    p.instagram && ["Instagram", `@${p.instagram}`, `https://www.instagram.com/${p.instagram}/`], p.tiktok && ["TikTok", `@${p.tiktok}`, `https://www.tiktok.com/@${p.tiktok}`],
  ].filter((x) => !!x);
  const coaches = [["High school coach", p.hs_coach, p.hs_coach_contact], ["AAU coach", p.aau_coach, p.aau_coach_contact]].filter(([, name, how]) => name || how);
  const subject = `?subject=${encodeURIComponent(`Recruiting: ${[p.name, p.grad_year, p.position].filter(Boolean).join(", ")}`)}`;
  const school = reach(p.hs_coach_contact);
  // The demo's players are made up, and their social handles belong to nobody.
  const fake = p.team_id === SAMPLE;
  // ?owner=1 is the player looking at their own page. ?preview only keeps a visit from being counted.
  const owner = q.owner === "1" && (mine || fake);
  const portrait = "size-28 rounded-2xl sm:size-40", reachable = !!contact.length || !!coaches.length;
  return (
    <>
      <header className="relative isolate overflow-hidden border-b border-white/10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={game ? `/media/game/${game.id}?poster` : "/images/film-room.jpg"} alt="" className="absolute inset-0 -z-10 size-full scale-110 object-cover blur-md" />
        <div className="absolute inset-0 -z-10 bg-linear-to-b from-[#09090B]/95 via-[#09090B]/85 to-[#09090B]" />
        <div className={`${WIDE} flex h-16 items-center justify-between gap-4`}><Logo />{fake && <span className="text-sm text-dim">Sample player</span>}</div>
        {!live && <div className={`${WIDE} pt-2`}><p className="rounded-lg border border-white/15 bg-white/5 px-4 py-3 text-chalk/90"><b className="font-semibold text-chalk">Only you can see this page.</b> {p.hidden_at ? <>You took it down. <Link href={`/athlete/${p.id}`} className="font-semibold text-chalk underline underline-offset-2">Put it back up</Link></> : <>It opens for coaches once you have a plan. <Link href="/billing" className="font-semibold text-chalk underline underline-offset-2">See plans</Link></>}</p></div>}
        {owner && live && <div className={`${WIDE} pt-2`}><p className="rounded-lg border border-accent-hi/40 bg-accent/10 px-4 py-3 text-chalk/90"><b className="font-semibold text-chalk">Your recruiting page is live.</b> Put this link in your IG &amp; TikTok bio and send it to coaches tonight.</p></div>}
        <div className={`${WIDE} grid gap-7 pt-5 pb-8 lg:pt-6`}>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
            <div className="flex min-w-0 flex-col items-start gap-6 sm:flex-row sm:items-center sm:gap-8">
              <div className="relative shrink-0">
                {!p.photo && owner ? <PhotoSlot id={p.id} className={portrait} /> : <Avatar player={p} className={`${portrait} border border-white/15 text-6xl shadow-xl shadow-black/50 sm:text-8xl`} />}
                {(!!p.photo || owner) && <span className="num absolute -right-3 -bottom-2.5 rounded-full border-2 border-ink bg-accent px-3 py-0.5 text-lg text-[#0a0a0a]">#{p.jersey}</span>}
              </div>
              <div className="min-w-0">
                <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm font-medium text-chalk/85"><Mark className="size-3.5" />Tapd Recruiting Profile</p>
                <h1 className="mt-3 text-3xl leading-[1.1] font-bold tracking-[-0.02em] break-words sm:text-5xl">{p.name}</h1>
                <p className="mt-2.5 text-base leading-relaxed text-chalk/75 sm:text-lg">{line}</p>
              </div>
            </div>
            <div className="grid shrink-0 gap-2.5 sm:flex sm:flex-wrap lg:max-w-72 lg:flex-col">
              {reels[0] && <a className="btn btn-go" href={`/media/reel/${reels[0].id}?download`}>Download {reels[0].kind === "coach" ? "16:9" : "9:16"} Reel</a>}
              {reachable && <a className="btn" href="#contact">Contact Athlete / Coach</a>}
              {live && <CopyLink path={`/p/${p.slug}`} share>Share Link</CopyLink>}
            </div>
          </div>
          {!!facts.length && <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none lg:gap-3">
            {facts.map(([k, v]) => <div key={k} className="min-w-0 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 max-sm:last:odd:col-span-2"><dt className="text-sm text-dim">{k}</dt><dd className={`num mt-0.5 leading-8 tracking-[-0.02em] break-words ${k === "Hometown" ? "text-lg" : "text-2xl"}`}>{v}</dd></div>)}
          </dl>}
        </div>
      </header>
      <main className={`${WIDE} py-6 lg:pb-16`}>
        <PublicReel playerId={p.id} reels={reels} preview={owner || mine || "preview" in q} campaign={typeof from === "string" ? from : undefined}
          summary={!!plays.length && <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-panel px-4 py-3">
            <h2 className="mr-2 text-sm text-dim max-sm:w-full">{total} {total === 1 ? "play" : "plays"} tagged in {games} {games === 1 ? "game" : "games"}</h2>
            <ul className="flex flex-wrap gap-2">{plays.map((t) => <li key={t.id} className="flex items-center gap-2 rounded-full bg-white/7 px-3 py-1 text-sm font-semibold"><span aria-hidden className="size-2 rounded-full" style={{ background: t.color }} /><span><span className="tabular-nums">{t.n}×</span> {t.label}</span></li>)}</ul></div>}
          about={p.bio && <section className="rounded-xl border border-white/10 bg-panel px-5 py-4"><h2 className="h2">About</h2><p className="mt-2 max-w-prose leading-relaxed whitespace-pre-line text-chalk/85">{p.bio}</p></section>}
          aside={(reachable || !!p.gpa || !!p.grad_year) && <section id="contact" aria-labelledby="contact-title" className="scroll-mt-6 rounded-xl border border-white/10 bg-panel p-5 transition-colors target:border-accent-hi">
            <h2 id="contact-title" className="h2">Academics &amp; Coach References</h2>
            {(!!p.gpa || !!p.grad_year) && <dl className="mt-4 flex gap-10">{[["GPA", p.gpa?.toFixed(2)], ["Graduates", p.grad_year]].filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-sm text-dim">{k}</dt><dd className="num text-2xl tracking-[-0.02em]">{v}</dd></div>)}</dl>}
            {(!!p.email || school) && <div className="mt-4 grid gap-2">
              {p.email && <a className="btn btn-go" href={`mailto:${p.email}${subject}`}>Email Athlete</a>}
              {school && <a className="btn" href={school.startsWith("mailto:") ? school + subject : school}>{school.startsWith("mailto:") ? "Email" : "Call"} High School Coach</a>}</div>}
            {!!coaches.length && <dl className="mt-5 grid gap-3.5 border-t border-white/10 pt-4">{coaches.map(([k, name, how]) => <div key={k}><dt className="text-sm text-dim">{k}</dt><dd className="font-semibold break-words">{name}{how && <span className="block font-normal text-chalk/85">{reach(how) ? <a className={`${LINK} inline-flex min-h-11 items-center`} href={reach(how)!}>{how}</a> : how}</span>}</dd></div>)}</dl>}
            {!!contact.length && <dl className="mt-5 grid gap-2 border-t border-white/10 pt-4">{contact.map(([k, v, href]) => <div key={k} className="flex items-center justify-between gap-4"><dt className="text-dim">{k}</dt><dd className="min-w-0 text-right font-medium break-words">
              {fake && href.startsWith("https") ? v : <a className={`${LINK} inline-flex min-h-11 items-center`} href={href} {...(href.startsWith("https") && { target: "_blank", rel: "noreferrer" })}>{v}</a>}</dd></div>)}</dl>}
          </section>} />
      </main>
      <footer className="border-t border-white/10"><div className={`${WIDE} flex flex-wrap items-center gap-x-6 py-6 text-dim`}><Link href="/" className="inline-flex min-h-11 items-center gap-2 hover:text-chalk"><Mark className="size-4" />Made with Tapd</Link><LegalLinks /></div></footer>
    </>
  );
}
