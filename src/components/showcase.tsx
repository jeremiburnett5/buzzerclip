import Link from "next/link";
import { directoryLine } from "@/lib/directory";
import { Laptop, Phone, Shot } from "./devices";
import { Arrow } from "./icons";
import { Levels } from "./levels";
import { Reveal } from "./motion";
import { Punch } from "./punch";

/** Recruiting, for players and parents. */
export function Recruiting({ page }: { page: string }) {
  const dir = directoryLine();
  return (
    <section id="recruiting" aria-labelledby="recruiting-title" className="tone-light overflow-hidden"><div className="wrap py-16 md:py-24 lg:py-28">
      <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-14">
        <div className="lg:col-span-5">
          <h2 id="recruiting-title" className="poster text-[clamp(2.8rem,6vw,5rem)] leading-[0.88] uppercase">There&apos;s a roster out there that needs you.</h2>
          {dir && <p className="poster mt-6 text-[clamp(4.5rem,12vw,7.5rem)] leading-none text-[#c2410c]">{dir.programs.toLocaleString("en-US")}</p>}
          {dir && <p className="mt-1 text-lg font-semibold">basketball programs in the directory</p>}
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-[#3d3832]"><Punch light>{dir ? `Every college program in the nation, D1 to JUCO, NAIA and HBCUs. Tapd matches you with the coaches who fit your game and gets your film in front of them. **${dir.programs.toLocaleString("en-US")} basketball programs** are in the directory, with **${dir.coaches.toLocaleString("en-US")}** staffs read from the schools' own sites.` : "D1 is one door. There are hundreds more. Tapd compares your height, position and grades with college basketball programs and helps you write to the staffs that fit."}</Punch></p>
          <ul className="bullets mt-6 text-lg">{["Women's and men's programs, D1 to junior college, including HBCUs", "Short email drafts that lead with your film", "See when your recruiting page is viewed"].map((x) => <li key={x}>{x}</li>)}</ul>
          <Link href={page} className="btn btn-lg mt-8 w-full sm:w-auto">View Sample Recruiting Page<Arrow /></Link>
        </div>
        <Reveal className="min-w-0 lg:col-span-7">
          <div className="hidden md:block"><Laptop src="/images/product/matches-desk.webp" alt="The Tapd college matches screen for a made-up player, with programs scored for fit" /></div>
          <div className="md:hidden"><Phone><Shot src="/images/product/matches-phone.webp" alt="College matches on a phone for a made-up player" width={390} height={844} /></Phone></div>
          <p className="mt-3 text-sm text-[#4e463e]">Real screen from Tapd. Sample matches for a made-up player. A score shows fit, not interest from a school.</p>
        </Reveal>
      </div>
      <h3 className="poster mt-16 text-[clamp(2.4rem,5vw,4rem)] leading-[0.9] uppercase">Every level of college. Every kind of athlete.</h3>
      <div className="mt-6"><Levels /></div>
      <p className="mt-5 max-w-3xl leading-relaxed text-[#3d3832]">A scholarship is a chance you go after, and nobody honest can promise you one. What we can do is give you everything you need to get seen and go after it.</p>
    </div></section>
  );
}
