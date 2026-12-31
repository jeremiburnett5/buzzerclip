import { existsSync } from "node:fs";
import { join } from "node:path";
import Link from "next/link";
import { Arrow } from "./icons";
import { LoopVideo } from "./loop-video";
import { Drift, Reveal } from "./motion";
import { Photo } from "./photo";
import { Punch } from "./punch";

// Sample plays for the picture. `at` is how far along the bar each one sits, in percent.
const PLAYS = [["0:14", "3PT", 6], ["1:02", "Steal", 27], ["2:18", "Finish", 56], ["3:05", "Assist", 79]] as const;
const LOOP = 12;

/** Small cards around the big one: a tidy grid on phones, floating from lg up. Their widths leave the labels on the big card clear. */
const CARDS = [
  { name: "athletes/teen-boy-basketball-game", alt: "A player driving with the ball in a gym", at: "50% 60%", badge: "16:9 coach reel", by: 9, place: "lg:top-0 lg:left-0 lg:w-52", shape: "lg:aspect-video" },
  { name: "athletes/girls-volleyball-player-spiking", alt: "A volleyball player in the air about to spike", at: "50% 35%", badge: "9:16 social reel", by: 5, place: "lg:top-4 lg:right-0 lg:w-34", shape: "lg:aspect-[9/16]" },
  { name: "athletes/teen-boy-soccer-dribbling", alt: "A soccer player controlling the ball", at: "50% 35%", badge: "Name and music", by: 4, place: "lg:bottom-0 lg:left-10 lg:w-48", shape: "lg:aspect-[4/3]" },
  { name: "athletes/teen-girl-holding-basketball", alt: "A player holding out a basketball", at: "50% 25%", badge: "Recruiting page", by: 8, place: "lg:right-6 lg:bottom-2 lg:w-44", shape: "lg:aspect-[5/4]" },
];

export function Breakdown({ page }: { page: string }) {
  // Drop real footage in at public/demo/center-loop.mp4, then rebuild and restart, and it plays here instead of the photo.
  const loop = existsSync(join(process.cwd(), "public", "demo", "center-loop.mp4"));
  return (
    <section id="breakdown" aria-labelledby="breakdown-title" className="overflow-hidden bg-ink">
      <div className="wrap grid items-center gap-10 py-14 md:py-24 lg:py-28 md:gap-14 xl:grid-cols-[2fr_3fr] xl:gap-16">
        <div>
          <p className="font-medium text-dim">What you get back</p>
          <h2 id="breakdown-title" className="display mt-3">One full game in. Everything a coach needs to see, out.</h2>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-dim md:mt-6"><Punch>{"You shouldn't need an editor, an agency or a famous team to get noticed. Tapd turns **one full game** into reels and a page that __put your best plays first__."}</Punch></p>
          <ul className="bullets mt-6 text-lg text-chalk/80 md:mt-8">{["**A coach reel.** Clean and wide, with your height, grades and jersey up front.", "**A vertical reel.** Your name, your plays and music, ready for Instagram and TikTok.", "**A recruiting page.** Film, grades, measurables and coach contacts on one link."].map((t) => <li key={t}><Punch>{t}</Punch></li>)}</ul>
          <Link href={page} className="btn btn-lg mt-8 w-full sm:w-auto md:mt-10">See a Finished Page<Arrow /></Link>
        </div>
        <Reveal className="min-w-0">
          <div className="relative isolate grid grid-cols-2 gap-3 lg:block lg:pt-24 lg:pr-24 lg:pb-28 lg:pl-8">
            <Photo name="athletes/teen-girl-basketball-with-spectators" alt="A player driving with the ball while a crowd watches" at="60% 40%" className="col-span-2 aspect-video rounded-xl border-white/15 shadow-2xl shadow-black">
              {loop && <LoopVideo src="/demo/center-loop.mp4" />}
              <div aria-hidden className="absolute inset-0 bg-linear-to-t from-[#09090B]/95 via-[#09090B]/25 via-45% to-transparent" />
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
