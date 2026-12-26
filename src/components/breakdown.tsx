import { existsSync } from "node:fs";
import { join } from "node:path";
import Link from "next/link";
import { Arrow, Bolt } from "./icons";
import { LoopVideo } from "./loop-video";
import { Drift, Reveal } from "./motion";
import { Photo } from "./photo";
import { Punch } from "./punch";

// Sample plays for the picture. `at` is how far along the bar each one sits, in percent.
const PLAYS = [["0:14", "3PT", 6], ["1:02", "STEAL", 27], ["2:18", "FINISH", 56], ["3:05", "ASSIST", 79]] as const;
const LOOP = 12;

/** Small cards around the big one: a tidy grid on phones, floating from lg up. Their widths leave the labels on the big card clear. */
const CARDS = [
  { name: "game-action", alt: "A player dunking over two defenders", at: "50% 15%", badge: "16:9 Coach Reel", by: 9, place: "lg:top-0 lg:left-0 lg:w-52", shape: "lg:aspect-video" },
  { name: "social-action", alt: "A player dribbling in front of a crowd", at: "58% 50%", badge: "9:16 TikTok Cut", by: 5, place: "lg:top-4 lg:right-0 lg:w-34", shape: "lg:aspect-[9/16]" },
  { name: "hero-dunk", alt: "A player hanging from the rim after a dunk", at: "50% 32%", badge: "Jersey #1 · 6 Plays", by: 4, place: "lg:bottom-0 lg:left-10 lg:w-48", shape: "lg:aspect-[4/3]" },
  { name: "athlete-portrait", alt: "A player holding a basketball", at: "50% 20%", badge: "Recruiting Page Live", by: 8, place: "lg:right-6 lg:bottom-2 lg:w-44", shape: "lg:aspect-[5/4]" },
];

const Pill = ({ children }: { children: React.ReactNode }) => <p className="flex items-center gap-2 rounded-md border border-white/15 bg-ink/85 px-2.5 py-1.5 text-[0.6875rem] leading-none font-semibold tracking-wide whitespace-nowrap uppercase">{children}</p>;

export function Breakdown({ film }: { film: string }) {
  // Drop real footage in at public/demo/center-loop.mp4, then rebuild and restart, and it plays here instead of the photo.
  const loop = existsSync(join(process.cwd(), "public", "demo", "center-loop.mp4"));
  return (
    <section id="breakdown" aria-labelledby="breakdown-title" className="overflow-hidden bg-ink">
      <div className="wrap grid items-center gap-10 py-14 md:py-24 lg:py-28 md:gap-14 xl:grid-cols-[2fr_3fr] xl:gap-16">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold tracking-widest text-accent-hi uppercase"><Bolt />Instant Breakdown</p>
          <h2 id="breakdown-title" className="display mt-5 text-4xl sm:text-5xl">No Wall Camera to Buy. No Waiting Days for Film.</h2>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-dim md:mt-6"><Punch>Other platforms sell mounted gym cameras and can take hours to return a breakdown. Tapd works with **the phone, camcorder, or Hudl export you already have**. Tap the plays as you watch, and your breakdown and both reels are ready __in minutes__.</Punch></p>
          <ul className="mt-6 grid gap-3 text-lg text-chalk/80 md:mt-8">{["**No wall camera.** Use the one you have.", "Play-by-play breakdown in __minutes, not days__", "**Zero editing software.** No editor."].map((t) => <li key={t} className="flex gap-3"><span className="mt-2.5 h-1 w-4 shrink-0 bg-accent-hi" /><span><Punch>{t}</Punch></span></li>)}</ul>
          <Link href={film} className="btn btn-go btn-lg mt-8 w-full sm:w-auto md:mt-10">Try the Film Room<Arrow /></Link>
        </div>
        <Reveal className="min-w-0">
          <div className="relative isolate grid grid-cols-2 gap-3 lg:block lg:pt-24 lg:pr-24 lg:pb-28 lg:pl-8">
            <div aria-hidden className="absolute -inset-x-16 -inset-y-20 -z-10 bg-[radial-gradient(closest-side_at_42%_45%,rgba(124,58,237,0.35),transparent),radial-gradient(closest-side_at_66%_60%,rgba(79,70,229,0.2),transparent)]" />
            <Photo name="film-room" alt="A player finishing at the rim in an indoor gym" at="50% 30%" className="col-span-2 aspect-video rounded-xl border-white/15 shadow-2xl shadow-black">
              {loop && <LoopVideo src="/demo/center-loop.mp4" />}
              <div aria-hidden className="absolute inset-0 bg-linear-to-t from-[#09090B]/95 via-[#09090B]/25 via-45% to-transparent" />
              <div className="absolute inset-x-3 top-3 flex flex-wrap justify-between gap-1.5 lg:top-8 lg:right-12 lg:left-4">
                <Pill><span className="size-1.5 animate-pulse rounded-full bg-accent-hi" />Breakdown Ready · 4 min</Pill>
                <Pill>Any camera · No hardware</Pill>
              </div>
              <div aria-hidden className="absolute inset-x-4 bottom-4 lg:right-14 lg:bottom-10">
                <div className="relative h-9 sm:h-7">{PLAYS.map(([time, play, at]) => <span key={time} className="play-tag absolute bottom-2 flex flex-col text-[0.6875rem] leading-tight font-semibold whitespace-nowrap sm:flex-row sm:gap-1.5 sm:text-xs" style={{ left: `${at}%`, animationDuration: `${LOOP}s`, animationDelay: `${(at / 100) * LOOP}s` }}><span className="stat">{time}</span>{play}</span>)}</div>
                <div className="relative h-1.5 rounded-sm bg-white/20">
                  <span className="scrub absolute inset-0 origin-left rounded-sm bg-accent-hi" style={{ animationDuration: `${LOOP}s` }} />
                  {PLAYS.map(([time, , at]) => <span key={time} className="absolute -inset-y-1 w-0.5 bg-white" style={{ left: `${at}%` }} />)}
                </div>
              </div>
            </Photo>
            {CARDS.map((c) => <Drift key={c.name} by={c.by} className={`lg:absolute ${c.place}`}>
              <Photo name={c.name} alt={c.alt} at={c.at} className={`flex aspect-[4/3] items-end border-white/15 p-2 shadow-xl shadow-black ${c.shape}`}>
                <p className="rounded bg-ink/90 px-2 py-1.5 text-[0.6875rem] leading-none font-semibold whitespace-nowrap">{c.badge}</p></Photo></Drift>)}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
