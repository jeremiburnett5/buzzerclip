import { Laptop } from "./devices";
import { Reveal } from "./motion";
import { Punch } from "./punch";

export function Breakdown() {
  return (
    <section id="breakdown" aria-labelledby="breakdown-title" className="overflow-hidden bg-[#0a0a0a]">
      <div className="wrap py-12 md:py-16">
        <h2 id="breakdown-title" className="poster max-w-4xl text-[clamp(2.8rem,7vw,5.4rem)] leading-[0.88] uppercase">One full game in. Everything a coach needs to see, out.</h2>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-dim"><Punch>{"You shouldn't need an editor, an agency or a famous team to get noticed. Tapd turns **one full game** into reels and a page that __put your best plays first__."}</Punch></p>
        <div className="mt-7 grid items-center gap-8 lg:mt-10 lg:grid-cols-[1fr_1.7fr] lg:gap-14"><ul className="grid gap-4">{[
          ["A coach reel", "Clean and wide, with your height, grades and jersey up front."],
          ["A vertical reel", "Your name, your plays and music, ready for Instagram and TikTok."],
          ["A recruiting page", "Film, grades, measurables and coach contacts on one link."],
        ].map(([title, text]) => <li key={title} className="border-t border-white/20 pt-3"><h3 className="poster text-3xl uppercase">{title}</h3><p className="mt-1 leading-relaxed text-dim">{text}</p></li>)}</ul>
        <Reveal className="min-w-0">
          <Laptop src="/images/product/recruit-desk.webp" alt="The Tapd recruiting page for Maya Hill, a made-up player, with her reel, grades and coach contacts" />
          <p className="mt-3 text-sm text-dim">Sample recruiting page. Maya Hill is made up, and her reel is stock footage.</p>
        </Reveal></div>
        <p className="mt-7 max-w-3xl text-lg leading-relaxed"><b className="font-semibold">Already have highlights from Hudl, YouTube, or a phone?</b> Upload the video straight into Tapd. We use that film for college matching and outreach.</p>
      </div>
    </section>
  );
}
