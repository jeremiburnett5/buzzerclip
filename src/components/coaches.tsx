import Link from "next/link";
import { Reveal } from "./motion";
import { Photo } from "./photo";
import { StartLink } from "./start-link";

const ALBUMS = [["score", "How they score", "Every basket we find, by player and shot."], ["turnovers", "Turnovers", "Where they give it away."], ["breaks", "Fast breaks", "When they run, and who finishes."], ["players", "Top players", "Who has to be stopped."]] as const;

/** Real pictures of the scouting page, taken with the sample game. The wide one is too small to read on a phone. */
export function AlbumShots({ room }: { room?: string }) {
  return (
    <figure>
      <Reveal className="hidden overflow-hidden rounded-xl border border-white/10 shadow-2xl shadow-black md:block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/scouting/score-wide.webp" width={1600} height={1000} loading="lazy" alt="A Tapd scouting page for a sample opponent. A shot at the rim is playing next to a list of their 4 baskets." className="h-auto w-full" /></Reveal>
      <ul className="-mx-5 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-3 md:mx-0 md:mt-6 md:grid md:grid-cols-4 md:overflow-visible md:px-0 md:pb-0 lg:gap-6">{ALBUMS.map(([id, name, text]) => <li key={id} className="w-[76%] max-w-80 shrink-0 snap-start md:w-auto md:max-w-none">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/images/scouting/${id}-phone.webp`} width={640} height={1280} loading="lazy" alt={`The ${name.toLowerCase()} album on a phone, for a sample opponent`} className="h-auto w-full rounded-xl border border-white/10" />
        <p className="mt-4 text-xl leading-tight font-bold">{name}</p><p className="mt-1 leading-relaxed text-dim">{text}</p></li>)}</ul>
      <figcaption className="mt-4 text-sm text-dim">Real screens from Tapd, showing a made-up opponent. Sample film from Pexels.{room && <> <Link href={room} className="font-semibold text-chalk underline underline-offset-4">Open the sample film room</Link></>}</figcaption>
    </figure>
  );
}

/** One line for boys' teams and one for girls' teams, side by side. */
export function ShutDown() {
  return (
    <div>
      <h3 className="display">Find their best player.</h3>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 md:mt-8 md:gap-5">{([["boys-basketball-game-with-crowd", "A player in blue guarding the ball in front of a full crowd", "50% 40%", "Shut him down.", "Boys' teams"], ["teen-girl-basketball-with-spectators", "A player with the ball while people watch from the side of the court", "70% 40%", "Shut her down.", "Girls' teams"]] as const).map(([name, alt, at, line, who]) =>
        <Photo key={who} deep name={`athletes/${name}`} alt={alt} at={at} className="flex aspect-[5/4] flex-col justify-end p-5 sm:p-8"><p className="font-medium text-chalk/80">{who}</p><p className="poster mt-1 text-[clamp(2.6rem,4.6vw,4.75rem)] leading-[0.94] uppercase">{line}</p></Photo>)}</div>
      <p className="mt-5 max-w-3xl text-lg leading-relaxed text-dim">Top Players puts their scorers in order from the clips Tapd finds. Open a number and watch every basket we found, back to back. Then decide who guards it.</p>
    </div>
  );
}

export function Aau() {
  return (
    <div className="grid overflow-hidden rounded-xl border border-white/10 bg-panel lg:grid-cols-[1.1fr_1fr]">
      <div className="grid grid-cols-2 gap-1"><Photo name="athletes/girls-basketball-team-huddle" alt="A basketball team in a huddle before a game" at="50% 60%" className="aspect-[4/5] rounded-none border-0 lg:aspect-auto lg:min-h-96" /><Photo name="athletes/teen-boys-outdoor-basketball" alt="Players jumping for a ball at an outdoor court" at="58% 50%" className="aspect-[4/5] rounded-none border-0 lg:aspect-auto" /></div>
      <div className="self-center p-6 sm:p-10"><p className="font-medium text-dim">AAU and club</p>
        <h3 className="mt-2 text-3xl leading-[1.08] font-bold tracking-[-0.03em] text-balance sm:text-4xl">Every player on your roster gets a highlight reel.</h3>
        <p className="mt-4 text-xl font-semibold">Your parents will thank you.</p>
        <p className="mt-2 text-lg leading-relaxed text-dim">Not only your leading scorer. The kid who takes the charge gets one too, with a name, a number and a recruiting page to send.</p></div>
    </div>
  );
}

/** Ties a coach's work to the mission. */
export function GetThemSeen() {
  return (
    <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
      <div><h3 className="display">You develop them.<br />We help get them seen.</h3>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-dim">You&apos;re in the gym early and you stay late. You know who can play at the next level. Tapd gives those players a reel, a recruiting page and a list of college programs that fit, from D1 to junior college.</p>
        <p className="mt-4 max-w-xl text-dim">No one can promise an offer. We can help your players go after one.</p></div>
      <div className="grid grid-cols-2 gap-3"><Photo name="athletes/basketball-coach-encouraging-players" alt="A basketball coach smiling and talking with two players" at="50% 25%" className="aspect-[4/5]" /><Photo name="athletes/girls-field-hockey-celebrating" alt="Field hockey teammates jumping together after a win" at="62% 50%" className="aspect-[4/5]" /></div>
    </div>
  );
}

/** The coaches' own part of the home page. Kept apart from recruiting on purpose, with one button. */
export function CoachSection({ room }: { room: string }) {
  return (
    <section id="albums" aria-labelledby="albums-title" className="overflow-hidden border-y border-accent-hi/40 bg-ink"><div className="wrap py-14 md:py-24 lg:py-28">
      <div className="grid items-center gap-8 lg:grid-cols-[1.25fr_1fr] lg:gap-14">
        <div><p className="font-medium text-chalk/80">For coaches</p>
          <h2 id="albums-title" className="poster mt-3 text-[clamp(3.1rem,6.4vw,6.75rem)] leading-[0.92] text-balance uppercase">Walk into every game with a plan.</h2>
          <p className="mt-5 max-w-xl text-xl leading-snug font-semibold md:mt-6 md:text-2xl">Stop losing your nights to film. Upload the game and get back to coaching.</p>
          <div className="mt-7"><StartLink role="coach">Scout Our Next Opponent</StartLink></div>
          <p className="mt-4 text-sm text-chalk/75">Live for girls&apos; and boys&apos; basketball. First game free to upload.</p></div>
        <Photo name="athletes/basketball-coach-talking-with-girl-player" alt="A coach holding a basketball and talking a player through a play" at="50% 30%" className="aspect-[4/3] shadow-2xl shadow-black lg:aspect-[5/6]" />
      </div>
      <div className="mt-14 md:mt-24"><h3 className="display max-w-4xl">Their whole game, sorted: how they score, turnovers, fast breaks, top players.</h3><div className="mt-7 md:mt-10"><AlbumShots room={room} /></div>
        <p className="mt-3 max-w-3xl leading-relaxed text-dim">Automatic clipping works best when the score is visible in the video. Scouting stays in your coach account and never shows on a player&apos;s recruiting page.</p></div>
      <div className="mt-14 md:mt-24"><ShutDown /></div>
      <div className="mt-14 md:mt-24"><Aau /></div>
      <div className="mt-14 md:mt-24"><GetThemSeen /></div>
    </div></section>
  );
}
