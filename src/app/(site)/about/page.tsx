import Link from "next/link";
import { Levels } from "@/components/levels";
import { PhotoWall } from "@/components/mission";
import { Photo } from "@/components/photo";
import { SiteShell } from "@/components/site-shell";
import { StartLink } from "@/components/start-link";

export const dynamic = "force-dynamic";
export const metadata = { title: "About", description: "Every athlete deserves to be seen. Tapd is for every high school, club and AAU sport, girls and boys, at every level." };

const PROMISES = [
  ["We'll work as hard as you do", "We'll give it everything we've got to get you seen and get you that offer. The offer is yours to earn. The effort is ours to give."],
  ["We'll put your best first", "Your best plays lead the reel. Your name is on it. Your page has everything a coach needs to say yes to a second look."],
  ["We'll tell you the truth", "Nobody can guarantee an offer or a scholarship, and we never will. We'll tell you what works, what doesn't yet, and what to do next."],
] as const;

export default function About() {
  return (
    <SiteShell>
      <section className="bg-ink"><div className="wrap grid items-center gap-9 pt-10 pb-14 md:gap-14 md:py-20 lg:grid-cols-[1.1fr_1fr]">
        <div><p className="font-medium text-chalk/80">Every sport. Every athlete. Every level.</p>
          <h1 className="poster mt-3 text-[clamp(3.2rem,7vw,6.5rem)] leading-[0.92] text-balance uppercase">Every athlete deserves to be seen.</h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-dim">There&apos;s a kid with real talent playing tonight, and no college coach is in the gym. No camera crew. No famous team. Nobody making calls. Tapd is for that kid.</p></div>
        <Photo eager name="athletes/soccer-friends-happy-embrace" alt="Two friends smiling with their arms around each other" at="50% 25%" className="aspect-[4/5] shadow-2xl shadow-black sm:aspect-[4/3] lg:aspect-[4/5]" />
      </div></section>
      <section className="bg-band"><div className="wrap grid gap-6 py-14 md:py-24 lg:grid-cols-2 lg:gap-16">
        <h2 className="display">Your talent is real. Let&apos;s put it in front of the coaches who can change your life.</h2>
        <div className="grid gap-4 text-lg leading-relaxed text-chalk/85">
          <p>You put in the work. Early mornings, long drives, empty gyms. You deserve to be seen for it.</p>
          <p>Getting recruited shouldn&apos;t depend on who you know, where you live, what school you go to or what your family can pay. So we built the tools that used to cost thousands: the reel, the recruiting page, and a way to reach coaches yourself.</p>
          <p className="text-xl font-semibold">We believe in you. Now let&apos;s make college coaches see it.</p></div>
      </div></section>
      <section className="bg-ink"><div className="wrap py-14 md:py-24">
        <h2 className="display">You belong here.</h2>
        <p className="mt-4 mb-8 max-w-3xl text-lg leading-relaxed text-dim md:mb-12">Girls and boys. Every high school, club and AAU sport. Every background. Public, private, charter and homeschool. First-year players and four-year starters. Anyone who competes is welcome.</p>
        <PhotoWall photos={[["girls-softball-teammates-talking", "Softball teammates talking on the mound", "50% 30%"], ["mother-daughter-karate-uniforms", "A mother and daughter laughing together in karate uniforms", "50% 35%"], ["high-school-football-packed-stands", "A football player running in front of full stands", "50% 60%"], ["girls-volleyball-team-huddle", "A volleyball team in a huddle"], ["cheerleading-coach-talking-with-athlete", "A coach kneeling to talk with a young cheerleader"]]} />
        <p className="mt-8 max-w-3xl text-lg leading-relaxed text-dim">Basketball is live today. Every other sport is in early access, and we&apos;re coming for all of them. <Link href="/sports" className="font-semibold text-chalk underline underline-offset-4">Find your sport</Link></p>
      </div></section>
      <section className="bg-band"><div className="wrap py-14 md:py-24"><h2 className="display">What you can hold us to</h2>
        <div className="mt-8 grid gap-4 md:mt-12 lg:grid-cols-3">{PROMISES.map(([t, x]) => <article key={t} className="rounded-lg border border-white/10 bg-panel p-6 sm:p-8"><h3 className="text-xl leading-snug font-semibold">{t}</h3><p className="mt-2.5 text-lg leading-relaxed text-dim">{x}</p></article>)}</div></div></section>
      <section className="bg-ink"><div className="wrap py-14 md:py-24"><h2 className="display max-w-3xl">College is bigger than D1.</h2><p className="mt-4 mb-8 max-w-2xl text-lg leading-relaxed text-dim">The right fit could be a big state school, a small college an hour away or an HBCU across the country. We want you to see all of it, and all of it to see you.</p><Levels />
        <div className="mt-10 flex flex-wrap items-center gap-4"><StartLink role="player">Let&apos;s Get You Seen</StartLink><p className="text-dim">First game free to upload.</p></div></div></section>
    </SiteShell>
  );
}
