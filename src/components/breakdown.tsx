import Link from "next/link";
import { Laptop, Phone, Shot } from "./devices";
import { Arrow } from "./icons";
import { Reveal } from "./motion";
import { Punch } from "./punch";

export function Breakdown({ page }: { page: string }) {
  return (
    <section id="breakdown" aria-labelledby="breakdown-title" className="overflow-hidden bg-[#0a0a0a]">
      <div className="wrap py-16 md:py-24 lg:py-28">
        <h2 id="breakdown-title" className="poster max-w-4xl text-[clamp(2.8rem,7vw,5.4rem)] leading-[0.88] uppercase">One full game in. Everything a coach needs to see, out.</h2>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-dim"><Punch>{"You shouldn't need an editor, an agency or a famous team to get noticed. Tapd turns **one full game** into reels and a page that __put your best plays first__."}</Punch></p>
        <ul className="mt-8 grid gap-6 md:grid-cols-3">{[
          ["A coach reel", "Clean and wide, with your height, grades and jersey up front."],
          ["A vertical reel", "Your name, your plays and music, ready for Instagram and TikTok."],
          ["A recruiting page", "Film, grades, measurables and coach contacts on one link."],
        ].map(([title, text]) => <li key={title} className="border-t border-white/20 pt-4"><h3 className="poster text-3xl uppercase">{title}</h3><p className="mt-2 leading-relaxed text-dim">{text}</p></li>)}</ul>
        <Reveal className="mt-12 grid items-end gap-8 lg:mt-16 lg:grid-cols-[18rem_1fr] lg:gap-12">
          <div>
            <Phone><Shot src="/images/sample-reel.webp" alt="A frame from a finished highlight reel, with the play and the player's name on screen" width={720} height={1280} /></Phone>
            <p className="mt-3 text-center text-sm font-semibold">Sample vertical reel</p>
          </div>
          <div>
            <Laptop src="/images/product/recruit-desk.webp" alt="A sample Tapd recruiting page for a made-up player, with film, grades and coach contacts" />
            <p className="mt-3 text-sm text-dim">Sample recruiting page. The player is made up.</p>
          </div>
        </Reveal>
        <Link href={page} className="btn btn-lg mt-8 w-full sm:w-auto">See a Finished Page<Arrow /></Link>
      </div>
    </section>
  );
}
