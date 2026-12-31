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
  ["Put it on the screen", "Play an album straight through with your team, or export it as one video. No more drawing it up from memory."],
] as const;

export default async function Coaches({ searchParams }: PageProps<"/coaches">) {
  const utm = utmOf(await searchParams), s = sample(), team = priceLine("team", "year"), program = priceLine("program", "year");
  const cta = <StartLink role="coach" utm={utm}>Scout Our Next Opponent</StartLink>;
  return (
    <SiteShell plain>
      <section className="overflow-hidden bg-ink"><div className="wrap pt-3 pb-14 md:pt-8 md:pb-20">
        <div className="grid items-end gap-x-14 lg:grid-cols-[1.2fr_1fr]">
          <h1 className="poster text-[clamp(3rem,6vw,6rem)] leading-[0.94] text-balance uppercase">Know exactly how they score before tipoff.</h1>
          <div><p className="mt-4 max-w-xl text-lg leading-relaxed text-dim">Upload the opponent&apos;s full game. Tapd automatically sorts their scoring plays, turnovers, and fast breaks into albums you can watch with your team.</p>
            <div className="mt-6">{cta}</div>
            <p className="mt-3 font-medium">First game free to upload. {team} for a team.</p><p className="mt-1 text-sm text-dim">Live for basketball, girls&apos; and boys&apos; teams.</p></div>
        </div>
        <Reveal className="mt-10 min-w-0"><AlbumPreview clips={sampleAlbums(s)} film={!!s.game} /></Reveal>
      </div></section>
      <section className="bg-band"><div className="wrap py-14 md:py-20"><h2 className="display">Walk into every game with a plan.</h2>
        <p className="mt-4 max-w-2xl text-xl leading-snug font-semibold">Stop losing your nights to film. Upload the game and get back to coaching.</p>
        <ul className="mt-8 grid gap-4 lg:grid-cols-3">{POINTS.map(([t, x]) => <li key={t} className="rounded-lg border border-white/10 bg-panel p-6 sm:p-8"><h3 className="text-xl font-semibold">{t}</h3><p className="mt-2 leading-relaxed text-dim">{x}</p></li>)}</ul>
        <p className="mt-5 max-w-3xl leading-relaxed text-dim">Automatic clipping works best when the score is visible in the video. Support for more kinds of film is coming. If a play gets missed, you can add it.</p>
      </div></section>
      <section className="bg-ink"><div className="wrap py-14 md:py-20"><ShutDown />
        <h2 className="display mt-14 max-w-4xl md:mt-20">Their whole game, sorted: how they score, turnovers, fast breaks, top players.</h2><div className="mt-7 md:mt-10"><AlbumShots /></div></div></section>
      <section className="bg-band"><div className="wrap space-y-14 py-14 md:space-y-20 md:py-20"><Aau /><GetThemSeen /></div></section>
      <section className="bg-ink"><div className="wrap py-14 md:py-20"><div className="mx-auto max-w-3xl rounded-xl bg-panel p-6 sm:p-10">
        <h2 className="display">One price. Your whole team.</h2>
        <dl className="mt-7 grid gap-6 sm:grid-cols-2">{[["Single Team / AAU", team], ["Full Program / High School", program]].map(([k, v]) => <div key={k}><dt className="font-semibold">{k}</dt><dd><span className="poster text-7xl leading-none">{v.split("/")[0]}</span> <span className="text-dim">/yr</span></dd></div>)}</dl>
        <p className="my-6 text-dim">Free to upload your first game, with no card. Automatic clipping has a monthly limit.</p>{cta}</div></div></section>
    </SiteShell>
  );
}
