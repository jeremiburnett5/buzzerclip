import Link from "next/link";
import { AlbumPreview } from "@/components/album-preview";
import { Aau, AlbumShots, GetThemSeen, ShutDown } from "@/components/coaches";
import { Reveal } from "@/components/motion";
import { SiteShell } from "@/components/site-shell";
import { StartLink } from "@/components/start-link";
import { priceLine } from "@/lib/plans";
import { sample, sampleAlbums } from "@/lib/sample";
import { utmOf } from "@/lib/utm";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Know exactly how they score before tipoff. | Tapd" }, description: "Upload the opponent's full game. Tapd automatically sorts their scoring plays, turnovers, and fast breaks into albums you can watch with your team." };

const POINTS = [
  ["Take away what they love", "Baskets sorted by player and shot type. You'll know who wants the three and who lives at the rim."],
  ["Go get the ball", "Every turnover we find, in one album. Show your guards who gets sloppy and where the steals are."],
  ["Put it on the screen", "Play an album straight through with your team, or export it as one video."],
] as const;

export default async function Coaches({ searchParams }: PageProps<"/coaches">) {
  const utm = utmOf(await searchParams), s = sample(), team = priceLine("team", "year"), program = priceLine("program", "year");
  const cta = <StartLink role="coach" utm={utm}>Scout Our Next Opponent</StartLink>;
  return (
    <SiteShell plain>
      <section className="relative isolate overflow-hidden bg-[#0a0a0a]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/athletes/basketball-coach-encouraging-players-1280.webp" srcSet="/images/athletes/basketball-coach-encouraging-players-640.webp 640w, /images/athletes/basketball-coach-encouraging-players-1280.webp 1280w" sizes="100vw" alt="A basketball coach smiling and talking with two players" className="hero-shot absolute inset-0 -z-10 size-full object-cover object-[50%_25%]" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(10,10,10,.4),rgba(10,10,10,.94))]" />
        <div className="wrap pt-10 pb-12 md:pb-16">
          <h1 className="poster max-w-5xl text-[clamp(3.1rem,9vw,6rem)] leading-[0.86] text-balance uppercase">Know exactly how they score before tipoff.</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-[#f6f1ea]">Upload the opponent&apos;s full game. Tapd automatically sorts their scoring plays, turnovers, and fast breaks into albums you can watch with your team.</p>
          <div className="mt-6">{cta}</div>
          <p className="mt-3 font-medium">First game free to upload. {team} for a team.</p>
          <p className="mt-1 text-sm text-[#f6f1ea]">Film cut in minutes. Live for basketball, girls&apos; and boys&apos; teams.</p>
          <Reveal className="mt-10 min-w-0"><AlbumPreview clips={sampleAlbums(s)} film={!!s.game} /></Reveal>
        </div>
      </section>
      <section className="tone-light"><div className="wrap py-16 md:py-24"><h2 className="poster text-[clamp(2.6rem,6vw,4.6rem)] leading-[0.88] uppercase">Walk into every game with a plan.</h2>
        <p className="mt-4 max-w-2xl text-xl leading-snug font-semibold">Stop losing your nights to film. Upload the game and get back to coaching.</p>
        <ul className="mt-10 grid gap-8 lg:grid-cols-3">{POINTS.map(([t, x]) => <li key={t} className="border-t-2 border-[#161310] pt-4"><h3 className="text-xl font-semibold">{t}</h3><p className="mt-2 leading-relaxed text-[#3d3832]">{x}</p></li>)}</ul>
      </div></section>
      <section className="bg-[#0a0a0a]"><div className="wrap py-16 md:py-24"><ShutDown />
        <h2 className="poster mt-16 max-w-4xl text-[clamp(2.4rem,5vw,4.2rem)] leading-[0.9] uppercase">Their whole game, sorted: how they score, turnovers, fast breaks, top players.</h2><div className="mt-8"><AlbumShots /></div></div></section>
      <section className="tone-light"><div className="wrap space-y-16 py-16 md:space-y-24 md:py-24"><Aau /><GetThemSeen /></div></section>
      <section className="bg-[#0a0a0a]"><div className="wrap py-16 md:py-24">
        <h2 className="poster text-[clamp(2.6rem,6vw,4.6rem)] leading-[0.88] uppercase">One price. Your whole team.</h2>
        <dl className="mt-8 grid gap-8 sm:grid-cols-2">{[["Single Team / AAU", team], ["Full Program / High School", program]].map(([k, v]) => <div key={k} className="border-t border-white/20 pt-4"><dt className="font-semibold">{k}</dt><dd><span className="poster text-7xl leading-none">{v.split("/")[0]}</span> <span className="text-dim">/yr</span></dd></div>)}</dl>
        <p className="my-6 text-dim">Free to upload your first game, with no card. Each plan includes unlimited games, subject to <Link href="/terms#fair-use" className="font-semibold underline underline-offset-4">fair use</Link>.</p>{cta}</div></section>
    </SiteShell>
  );
}
