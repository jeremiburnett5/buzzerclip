import Link from "next/link";
import { Laptop, Phone } from "./devices";
import { Reveal } from "./motion";
import { Photo } from "./photo";
import { StartLink } from "./start-link";

const ALBUMS = [["score", "How they score", "Every basket we find, by player and shot."], ["turnovers", "Turnovers", "Where they give it away."], ["breaks", "Fast breaks", "When they run, and who finishes."], ["players", "Top players", "Who has to be stopped."]] as const;

/** Real pictures of the scouting page, taken with the sample game. The wide one is too small to read on a phone. */
export function AlbumShots({ room }: { room?: string }) {
  return (
    <figure>
      <Reveal className="hidden md:block">
        <Laptop src="/images/scouting/score-wide.webp" alt="A Tapd scouting page for a sample opponent. One of their baskets is playing next to a list of the rest." /></Reveal>
      <ul className="-mx-5 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-3 md:mx-0 md:mt-8 md:grid md:grid-cols-4 md:overflow-visible md:px-0 md:pb-0 lg:gap-6">{ALBUMS.map(([id, name, text]) => <li key={id} className="w-[62%] max-w-72 shrink-0 snap-start md:w-auto md:max-w-none">
        <Phone>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/images/scouting/${id}-phone.webp`} width={640} height={1280} loading="lazy" alt={`The ${name.toLowerCase()} album on a phone, for a sample opponent`} className="h-auto w-full" />
        </Phone>
        <p className="mt-4 text-xl leading-tight font-bold">{name}</p><p className="mt-1 leading-relaxed text-dim">{text}</p></li>)}</ul>
      <figcaption className="mt-4 text-sm text-dim">Real screens from Tapd, showing a made-up opponent.{room && <> <Link href={room} prefetch={false} className="inline-flex min-h-11 items-center font-semibold text-chalk underline underline-offset-4">Open the sample film room</Link></>}</figcaption>
    </figure>
  );
}

/** One line for boys' teams and one for girls' teams, side by side. */
export function ShutDown({ short }: { short?: boolean }) {
  return (
    <div>
      <h3 className="display">Find their best player.</h3>
      <div className="mt-6 grid gap-3 grid-cols-2 md:mt-8 md:gap-5">{([["boys-basketball-game-with-crowd", "A player in blue guarding the ball in front of a full crowd", "50% 40%", "Shut him down.", "Boys' teams"], ["teen-girl-basketball-with-spectators", "A player with the ball while people watch from the side of the court", "70% 40%", "Shut her down.", "Girls' teams"]] as const).map(([name, alt, at, line, who]) =>
        <Photo key={who} deep name={`athletes/${name}`} alt={alt} at={at} className={`flex flex-col justify-end rounded-none border-0 p-4 sm:p-8 ${short ? "aspect-[1/1] sm:aspect-[2/1] lg:aspect-[21/8]" : "aspect-[4/5] sm:aspect-[5/4] lg:aspect-[16/9]"}`}><p className="font-medium text-chalk/80">{who}</p><p className="poster mt-1 text-[clamp(2.1rem,5vw,5.2rem)] leading-[0.9] uppercase">{line}</p></Photo>)}</div>
      <p className="mt-5 max-w-3xl text-lg leading-relaxed text-dim">Top Players puts their scorers in order from the clips Tapd finds. Open a number and watch every basket we found, back to back. Then decide who guards them.</p>
    </div>
  );
}

/** What a coach's own players get out of it. */
export function ForYourPlayers() {
  return (
    <div className="grid gap-px bg-white/15 md:grid-cols-2">{([["Every player on your roster gets a highlight reel.", "Your parents will thank you.", <>A team plan covers up to 15 players. Running more than one AAU or school team? <Link key="p" href="/pricing#plans" className="font-semibold text-chalk underline underline-offset-4">Full Program</Link> covers all of them.</>],
      ["You develop them. We help get them seen.", "You know who can play at the next level.", "Give them a reel, a recruiting page and a list of college programs that fit, from D1 to junior college. No one can promise an offer. We can help your players go after one."]] as const).map(([title, line, text]) =>
      <div key={title} className="bg-[#1a1a1a] p-6 sm:p-8"><h3 className="poster text-[clamp(2rem,3.4vw,3rem)] leading-[0.92] uppercase">{title}</h3><p className="mt-3 text-lg font-semibold">{line}</p><p className="mt-1.5 leading-relaxed text-dim">{text}</p></div>)}</div>
  );
}

/** The coaches' own part of the home page. Kept apart from recruiting on purpose, with one button. */
export function CoachSection({ room }: { room: string }) {
  return (
    <section id="albums" aria-labelledby="albums-title" className="overflow-hidden bg-[#0a0a0a]"><div className="wrap py-12 md:py-16">
      <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
        <div>
          <h2 id="albums-title" className="poster text-[clamp(3.2rem,7vw,6rem)] leading-[0.86] text-balance uppercase">Walk into every game with a plan.</h2>
          <p className="mt-5 max-w-xl text-xl leading-snug font-semibold md:mt-6 md:text-2xl">Stop losing your nights to film. Upload the game and get back to coaching.</p>
          <div className="mt-7"><StartLink role="coach">Scout Our Next Opponent</StartLink></div>
          <p className="mt-4 text-sm text-chalk/75">Live for girls&apos; and boys&apos; basketball. Try your first game free.</p></div>
        <figure className="min-w-0">
          <Laptop src="/images/scouting/score-wide.webp" alt="A Tapd scouting page for a sample opponent. One of their baskets is playing next to a list of the rest." />
          <figcaption className="mt-3 flex flex-wrap items-center gap-x-4 text-sm text-dim">Real screen from Tapd, showing a made-up opponent.<Link href={room} prefetch={false} className="inline-flex min-h-11 items-center font-semibold text-chalk underline underline-offset-4">Open the sample film room</Link></figcaption>
        </figure>
      </div>
      <h3 className="poster mt-9 max-w-4xl text-[clamp(2.4rem,5vw,4.2rem)] leading-[0.9] uppercase md:mt-12">Their whole game, sorted: how they score, turnovers, fast breaks, top players.</h3>
      <p className="mt-3 max-w-3xl leading-relaxed text-dim">Scouting stays in your coach account and never shows on a player&apos;s recruiting page.</p>
      <div className="mt-9 md:mt-12"><ShutDown short /></div>
      <div className="mt-8 md:mt-12"><ForYourPlayers /></div>
    </div></section>
  );
}
