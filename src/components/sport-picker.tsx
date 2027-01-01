import Link from "next/link";
import { sidesOf, SPORT_PAGES } from "@/lib/sport-pages";
import { TellUs } from "./early-access";
import { Arrow } from "./icons";

/** The ones on the homepage. Every other sport is a tap away. */
const FIRST = ["basketball", "football", "volleyball", "soccer", "softball", "track-and-field"];

/** Every sport, with a page for each, and a place to add one that's missing. */
export function SportPicker({ top }: { top?: boolean }) {
  const Title = top ? "h1" : "h2", list = top ? SPORT_PAGES : FIRST.flatMap((x) => SPORT_PAGES.find((s) => s.slug === x) ?? []);
  return (
    <section id="sports" aria-labelledby="sports-title" className="bg-[#0a0a0a]"><div className="wrap py-12 md:py-16">
      <Title id="sports-title" className="poster text-[clamp(2.6rem,6vw,4.8rem)] leading-[0.88] uppercase">Every sport. Every athlete. Every level.</Title>
      <p className="mt-5 max-w-2xl text-lg leading-relaxed text-dim">Girls&apos; and boys&apos; teams, all of them. Basketball is live now. Every other sport is in early access, so pick yours and get in line.</p>
      <ul className={`mt-7 grid grid-cols-2 gap-2 md:grid-cols-3 ${top ? "lg:grid-cols-5" : ""}`}>{list.map((s) => <li key={s.slug}>
        <Link href={`/sports/${s.slug}`} className={`flex h-full min-h-24 flex-col justify-between gap-3 p-4 transition-colors ${s.live ? "bg-[#ff4d1a] text-[#0a0a0a] hover:bg-[#ff6a3d]" : "bg-[#1a1a1a] hover:bg-[#242424]"}`}>
          <span className="poster text-2xl leading-none uppercase sm:text-3xl">{s.name}</span>
          <span className={`text-sm ${s.live ? "text-[#0a0a0a]" : "text-dim"}`}><span className="block">{sidesOf(s).map(([, text]) => text).join(", ")}</span>{s.live ? <b className="font-semibold">Live now</b> : "Early access"}</span></Link></li>)}</ul>
      {top ? <TellUs /> : <Link href="/sports" className="btn btn-lg mt-5 w-full sm:w-auto">See all {SPORT_PAGES.length} sports<Arrow /></Link>}
    </div></section>
  );
}
