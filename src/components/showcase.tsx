import Link from "next/link";
import { directoryLine } from "@/lib/directory";
import { Laptop, Phone, Shot } from "./devices";
import { Arrow } from "./icons";
import { Levels } from "./levels";
import { Reveal } from "./motion";

/** What college matching does, in the same words everywhere. */
export const MATCHING = "Find the college programs that fit you. Tapd matches you by position, size, grades and location, then helps you write personal emails to coaches. You approve every email before it's sent.";

/** Recruiting, for players and parents. */
export function Recruiting({ page }: { page: string }) {
  const dir = directoryLine();
  return (
    <section id="recruiting" aria-labelledby="recruiting-title" className="tone-light overflow-hidden"><div className="wrap py-12 md:py-16">
      <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-14">
        <div className="lg:col-span-5">
          <h2 id="recruiting-title" className="poster text-[clamp(2.8rem,6vw,5rem)] leading-[0.88] uppercase">There&apos;s a roster out there that needs you.</h2>
          {dir && <p className="poster mt-4 text-[clamp(4.5rem,12vw,7.5rem)] leading-none text-[#c2410c]">{dir.programs.toLocaleString("en-US")}</p>}
          {dir && <p className="mt-1 text-lg font-semibold">basketball programs in the directory</p>}
          <p className="mt-4 max-w-lg text-lg leading-relaxed text-[#3d3832]">{MATCHING}</p>
          {dir && <p className="mt-3 max-w-lg leading-relaxed text-[#3d3832]">Women&apos;s and men&apos;s teams, with {dir.coaches.toLocaleString("en-US")} staffs read from the schools&apos; own sites.</p>}
          <Link href={page} className="btn btn-lg mt-6 w-full sm:w-auto">View Sample Recruiting Page<Arrow /></Link>
        </div>
        <Reveal className="min-w-0 lg:col-span-7">
          <div className="hidden md:block"><Laptop src="/images/product/matches-desk.webp" alt="The Tapd college matches screen for a made-up player, with programs scored for fit" /></div>
          <div className="max-h-80 overflow-hidden md:hidden"><Phone><Shot src="/images/product/matches-phone.webp" alt="College matches on a phone for a made-up player" width={390} height={844} /></Phone></div>
          <p className="mt-3 text-sm text-[#4e463e]">Real screen from Tapd. Sample matches for a made-up player. A score shows fit, not interest from a school.</p>
        </Reveal>
      </div>
      <h3 className="poster mt-10 text-[clamp(2.4rem,5vw,4rem)] leading-[0.9] uppercase">Every level of college. Every kind of athlete.</h3>
      <div className="mt-5"><Levels /></div>
      <p className="mt-4 max-w-3xl leading-relaxed text-[#3d3832]">A scholarship is a chance you go after, and nobody honest can promise you one. What we can do is give you everything you need to get seen and go after it.</p>
    </div></section>
  );
}
