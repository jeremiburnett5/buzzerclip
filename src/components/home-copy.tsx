import { FREE, REFUND } from "@/lib/plans";

const QUESTIONS = [
  ["What does the free first upload include?", FREE],
  ["What kind of film works?", "Phone, camcorder or a Hudl export of a full game. Automatic clipping works best when the score is visible in the video, in a graphic or on the gym scoreboard. Support for more kinds of film is coming."],
  ["What if Tapd misses a play?", "Add it yourself in a few taps. You check the plays before they go in a reel, so nothing goes out that you haven't seen."],
  ["Which sports does Tapd cover?", "Basketball is live now, for girls and boys. Every other sport is in early access. Pick yours on the Sports page and we'll email you when it's ready."],
  ["Does Tapd guarantee an offer or a scholarship?", "No, and be careful with anyone who does. We promise effort and tools: the reel, the page, the college list and the email drafts to help you get seen and go after offers."],
  ["What does a college coach see when they open my link?", "Your film first, then your height, position, class year, GPA and coach references on one page. There's no login. No one can promise a coach will open it, but nothing is in the way when they do."],
  ["How long does it take?", "Athlete highlights are ready within an hour. Coach film is cut in minutes. You can close the tab while Tapd works and come back to it."],
  ["Is there a limit on automatic clipping?", "Each plan includes unlimited games, subject to a fair-use policy. Fair use means the account is for that athlete's games, or a team's own games and the opponents it's scouting. The policy is on the Terms page."],
  ["How do cancellations and the First-Reel Guarantee work?", REFUND],
];

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="tone-light">
      <div className="wrap py-12 md:py-16">
        <h2 id="faq-title" className="poster max-w-4xl text-[clamp(2.6rem,6vw,4.8rem)] leading-[0.88] uppercase">Straight answers for players, parents and coaches.</h2>
        <div className="mt-7 divide-y divide-[#161310]/15 border-y border-[#161310]/15">{QUESTIONS.map(([q, a]) => <details key={q} className="group py-1.5">
          <summary className="cursor-pointer min-h-11 list-none items-center! text-lg leading-snug sm:text-xl font-semibold">{q}</summary>
          <p className="mt-1 mb-4 max-w-3xl leading-relaxed text-[#3d3832]">{a}</p>
        </details>)}</div>
      </div>
    </section>
  );
}
