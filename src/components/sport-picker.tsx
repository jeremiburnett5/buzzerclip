import Link from "next/link";
import { sidesOf, SPORT_PAGES } from "@/lib/sport-pages";
import { TellUs } from "./early-access";

/** Every sport, with a page for each, and a place to add one that's missing. */
export function SportPicker({ top }: { top?: boolean }) {
  const Title = top ? "h1" : "h2";
  return (
    <section id="sports" aria-labelledby="sports-title" className="bg-ink"><div className="wrap py-14 md:py-24">
      <p className="font-medium text-dim">High school, club, travel and AAU</p>
      <Title id="sports-title" className="display mt-3">Every sport. Every athlete. Every level.</Title>
      <p className="mt-5 max-w-2xl text-lg leading-relaxed text-dim">Girls&apos; and boys&apos; teams, all of them. Basketball is live now. Every other sport is in early access, so pick yours and get in line.</p>
      <ul className="mt-8 grid grid-cols-2 gap-2.5 md:mt-10 md:grid-cols-3 lg:grid-cols-5 lg:gap-3">{SPORT_PAGES.map((s) => <li key={s.slug}>
        <Link href={`/sports/${s.slug}`} className={`flex h-full min-h-24 flex-col justify-between gap-3 rounded-lg p-4 transition-colors ${s.live ? "bg-accent hover:bg-accent-hi" : "bg-panel hover:bg-raise"}`}>
          <span className="leading-tight font-semibold sm:text-lg">{s.name}</span>
          <span className={`text-sm ${s.live ? "text-white" : "text-dim"}`}><span className="block">{sidesOf(s).map(([, text]) => text).join(", ")}</span>{s.live ? <b className="font-semibold">Live now</b> : "Early access"}</span></Link></li>)}</ul>
      <TellUs />
    </div></section>
  );
}
