import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EarlyAccess } from "@/components/early-access";
import { Levels } from "@/components/levels";
import { Photo } from "@/components/photo";
import { SiteShell } from "@/components/site-shell";
import { StartLink } from "@/components/start-link";
import { sidesOf, sportPage, type Side } from "@/lib/sport-pages";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/sports/[sport]">): Promise<Metadata> {
  const s = sportPage((await params).sport);
  return s ? { title: s.name, description: s.live ? "Send a full basketball game. Get back a highlight reel and a recruiting page to send to college coaches." : `Tapd is coming to ${s.name}. Get early access for high school, club and travel athletes.` } : { title: "Sport not found" };
}

export default async function SportPage({ params }: PageProps<"/sports/[sport]">) {
  const s = sportPage((await params).sport);
  if (!s) notFound();
  const sides = sidesOf(s), only = sides.length === 1 && sides[0][0] === "coed", photo = s.photo;
  // Girls play football and boys play softball, so the form always offers both.
  const pick: Side[] = only ? ["coed"] : ["girls", "boys", ...(s.sides.coed ? ["coed" as const] : [])];
  return (
    <SiteShell>
      <section className="bg-ink"><div className={`wrap grid items-center gap-8 pt-8 pb-14 md:gap-14 md:py-20 ${photo ? "lg:grid-cols-2" : ""}`}>
        <div>
          <Link href="/sports" className="inline-flex min-h-11 items-center text-dim underline-offset-4 hover:text-chalk hover:underline">All sports</Link>
          <p className={`mt-3 w-fit rounded-md px-3 py-2 text-sm leading-none font-semibold ${s.live ? "bg-accent text-[#0a0a0a]" : "border border-accent-hi/50 bg-accent/15"}`}>{s.live ? "Live now" : "Early access"}</p>
          <h1 className={`poster mt-4 leading-[0.9] text-balance uppercase ${photo ? "text-[clamp(3rem,6vw,5.5rem)]" : "text-[clamp(4rem,15vw,12rem)]"}`}>{s.name}</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-dim">{s.live ? "You put in the work. You deserve to be seen. Send a full game and get back a highlight reel, a recruiting page and a list of colleges that fit." : `We're building Tapd for ${s.name.toLowerCase()} coaches and players. Join the list to hear when it's ready.`}</p>
          <p className="mt-3 max-w-xl text-lg leading-relaxed text-dim">For high school teams, plus {s.clubs}.</p>
          {s.live ? <div className="mt-7 flex flex-wrap gap-3"><StartLink role="player">Get My Highlight Reel</StartLink><StartLink role="coach" plain>Scout Our Next Opponent</StartLink></div>
            : <a href="#early" className="btn btn-go btn-lg mt-7 w-full sm:w-auto">Get Early Access</a>}
        </div>
        {photo && <Photo eager name={`athletes/${photo[0]}`} alt={photo[1]} at={photo[2]} className="aspect-[4/3] shadow-2xl shadow-black lg:aspect-[5/4]" />}
      </div></section>
      <section className="bg-band"><div className="wrap py-14 md:py-20">
        <div className={`grid gap-4 lg:gap-5 ${sides.length > 2 ? "lg:grid-cols-3" : sides.length > 1 ? "lg:grid-cols-2" : "max-w-3xl"}`}>{sides.map(([id, text]) => { const v = s.sides[id]!; return <article key={id} id={id} className="scroll-mt-20 rounded-lg border border-white/10 bg-panel p-6 sm:p-9">
          <h2 className="text-2xl leading-tight font-bold tracking-[-0.02em] sm:text-3xl">{only ? s.name : `${text} ${s.name}`}</h2>
          <p className="mt-3 text-lg leading-relaxed text-chalk/85">{v.text}</p>
          <h3 className="mt-6 font-semibold">What to get on film</h3><ul className="bullets mt-2.5 text-dim">{v.film.map((x) => <li key={x}>{x}</li>)}</ul>
          {s.live && id !== "coed" && <div className="mt-7 border-t border-line pt-6"><p className="font-medium text-dim">Coaching {text.toLowerCase()} {s.name.toLowerCase()}?</p><p className="mt-1 text-2xl leading-tight font-bold tracking-[-0.02em]">Find their best player. Shut {id === "girls" ? "her" : "him"} down.</p><p className="mt-2 leading-relaxed text-dim">Upload the opponent&apos;s full game and get it back sorted: how they score, turnovers, fast breaks, top players.</p></div>}</article>; })}</div>
        {s.live ? <p className="mt-6 max-w-3xl leading-relaxed text-dim">Automatic clipping works best when the score is visible in the video. Support for more kinds of film is coming.</p>
          : <div id="early" className="mt-10 grid scroll-mt-20 items-start gap-8 md:mt-14 lg:grid-cols-2 lg:gap-14">
            <div><h2 className="display">We believe in you. Get in early.</h2><p className="mt-4 max-w-lg text-lg leading-relaxed text-dim">Automatic clipping isn&apos;t ready for {s.name} yet, and we won&apos;t pretend it is. Tell us who you are and we&apos;ll email you when it&apos;s your turn.</p><p className="mt-5 max-w-lg text-lg leading-relaxed"><b>Coaches, get in early too.</b> You develop them. We help get them seen.</p></div>
            <EarlyAccess sport={s.slug} name={s.name} sides={pick} /></div>}
      </div></section>
      <section className="bg-ink"><div className="wrap py-14 md:py-20"><h2 className="display max-w-3xl">There&apos;s more than one way to play in college.</h2><p className="mt-4 mb-8 max-w-2xl text-lg leading-relaxed text-dim">Not every school offers every sport, and no one can promise you a spot. Getting seen by the right ones gives you a real shot at going after it.</p><Levels /></div></section>
    </SiteShell>
  );
}
