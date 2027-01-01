import { Audience } from "@/components/audience";
import { Phone, Shot } from "@/components/devices";
import { SiteShell } from "@/components/site-shell";
import { StartLink } from "@/components/start-link";

export const dynamic = "force-dynamic";
export const metadata = { title: "How it works", description: "Send a full game. Athletes get highlights ready within an hour. Coaches get film cut in minutes." };

export default function Page() {
  return (
    <SiteShell>
      <section className="bg-[#0a0a0a]"><div className="wrap grid items-end gap-10 pt-12 pb-14 md:pt-16 lg:grid-cols-[1.2fr_16rem]">
        <div>
          <h1 className="poster max-w-4xl text-[clamp(3.1rem,8vw,6rem)] leading-[0.86] uppercase">Send the game. Get the work back.</h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-dim">Athletes get highlights ready within an hour. Coaches get film cut in minutes. You check every play before it goes out.</p>
          <div className="mt-6 flex flex-wrap gap-3"><StartLink role="player">Get Their Highlight Reel</StartLink><StartLink role="coach">Scout Our Next Opponent</StartLink></div>
        </div>
        <Phone><Shot src="/images/sample-reel.webp" alt="A frame from a finished highlight reel, with the play and the player's name on screen" width={720} height={1280} /></Phone>
      </div></section>
      <Audience />
    </SiteShell>
  );
}
