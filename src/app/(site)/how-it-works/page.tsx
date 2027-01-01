import { Audience } from "@/components/audience";
import { SiteShell } from "@/components/site-shell";
import { StartLink } from "@/components/start-link";

export const dynamic = "force-dynamic";
export const metadata = { title: "How it works", description: "Send a full game. Athletes get highlights ready within an hour. Coaches get film cut in minutes." };

export default function Page() {
  return (
    <SiteShell>
      <section className="bg-ink"><div className="wrap pt-10 pb-6 md:pt-16">
        <h1 className="poster max-w-4xl text-[clamp(2.8rem,6vw,5.2rem)] leading-[0.92] uppercase">Send the game. Get the work back.</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-dim">Athletes get highlights ready within an hour. Coaches get film cut in minutes. You check every play before it goes out.</p>
        <div className="mt-6 flex flex-wrap gap-3"><StartLink role="player">Get Their Highlight Reel</StartLink><StartLink role="coach">Scout Our Next Opponent</StartLink></div>
      </div></section>
      <Audience />
    </SiteShell>
  );
}
