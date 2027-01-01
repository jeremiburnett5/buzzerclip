import { Audience } from "@/components/audience";
import { Phone, Shot } from "@/components/devices";
import { SiteShell } from "@/components/site-shell";
import { MATCHING } from "@/components/showcase";
import { StartLink } from "@/components/start-link";

export const dynamic = "force-dynamic";
export const metadata = { title: "How it works", description: "Send a full game. Athletes get highlights ready within an hour. Coaches get film cut in minutes." };

export default function Page() {
  return (
    <SiteShell>
      <section className="bg-[#0a0a0a]"><div className="wrap grid items-end gap-10 pt-12 pb-14 md:pt-16 lg:grid-cols-[1.2fr_16rem]">
        <div>
          <h1 className="poster max-w-4xl text-[clamp(3.1rem,8vw,6rem)] leading-[0.86] uppercase">Send the game. Get your film back, ready to watch.</h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-dim">Athletes get highlights ready within an hour. Coaches get film cut in minutes. You check every play before it goes out.</p>
          <div className="mt-6 flex flex-wrap gap-3"><StartLink role="player">Get Their Highlight Reel</StartLink><StartLink role="coach" plain>Scout Our Next Opponent</StartLink></div>
        </div>
        <Phone><Shot src="/images/sample-reel.webp" alt="A frame from Maya Hill's sample highlight reel, with the play and her name on screen" width={720} height={1280} /></Phone>
      </div></section>
      <Audience page />
      <section className="bg-[#0a0a0a]"><div className="wrap grid gap-10 py-12 md:py-20 lg:grid-cols-2 lg:gap-16">
        <div><h2 className="poster text-[clamp(2.4rem,5vw,4rem)] leading-[0.9] uppercase">Already have highlights?</h2><p className="mt-4 text-lg leading-relaxed text-dim">Already have highlights from Hudl, YouTube, or a phone? Upload the video straight into Tapd. We use that film for college matching and outreach.</p></div>
        <div><h2 className="poster text-[clamp(2.4rem,5vw,4rem)] leading-[0.9] uppercase">Then go get recruited.</h2><p className="mt-4 text-lg leading-relaxed text-dim">{MATCHING}</p></div>
      </div></section>
    </SiteShell>
  );
}
