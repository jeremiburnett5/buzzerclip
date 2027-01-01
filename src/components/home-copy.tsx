const QUESTIONS = [
  ["What kind of film works?", "Phone, camcorder or a Hudl export of a full game. Automatic clipping works best when the score is visible in the video, in a graphic or on the gym scoreboard. Support for more kinds of film is coming."],
  ["What if Tapd misses a play?", "Add it yourself in a few taps. You check the plays before they go in a reel, so nothing goes out that you haven't seen."],
  ["Which sports does Tapd cover?", "Basketball is live now, for girls and boys. Every other sport is in early access. Pick yours on the Sports page and we'll email you when it's ready."],
  ["Do club and AAU teams count?", "Yes. High school, club, travel, AAU, or no team at all. You don't need your school to sign up for anything."],
  ["What if my kid isn't a D1 recruit?", "Most college athletes don't play D1. Tapd helps you reach D2, D3, NAIA, junior college and HBCU programs too, so you can write to staffs that fit."],
  ["Does Tapd guarantee an offer or a scholarship?", "No, and be careful with anyone who does. We promise effort and tools: the reel, the page, the college list and the email drafts to help you get seen and go after offers."],
  ["What does a college coach see when they open my link?", "Your film first, then your height, position, class year, GPA and coach references on one page. There's no login. No one can promise a coach will open it, but nothing is in the way when they do."],
  ["How long does it take?", "Athlete highlights are ready within an hour. Coach film is cut in minutes. You can close the tab while Tapd works and come back to it."],
  ["Is there a limit on automatic clipping?", "Each plan includes unlimited games, subject to a fair-use policy. Fair use means the account is for that athlete's or team's own games. The policy is on the Terms page."],
  ["Can other teams see our scouting albums?", "No. Albums belong to the coach's account and stay separate from recruiting pages."],
  ["Can we use Tapd if our school already has Hudl?", "Yes. Export a game from Hudl and upload it to Tapd. Players don't need a school plan to start."],
  ["How do cancellations and the First-Reel Guarantee work?", "Cancel any time from your Billing page, with no contracts. If your first reel isn't worth sending to a coach, click Request First-Reel Refund there within 7 days of buying your first player plan for a full refund."],
];

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="tone-light">
      <div className="wrap py-16 md:py-24 lg:py-28">
        <h2 id="faq-title" className="poster max-w-4xl text-[clamp(2.6rem,6vw,4.8rem)] leading-[0.88] uppercase">Straight answers for players, parents and coaches.</h2>
        <div className="mt-10 divide-y divide-[#161310]/15 border-y border-[#161310]/15">{QUESTIONS.map(([q, a]) => <details key={q} className="group py-5">
          <summary className="cursor-pointer list-none text-xl leading-snug font-semibold">{q}</summary>
          <p className="mt-3 max-w-3xl leading-relaxed text-[#3d3832]">{a}</p>
        </details>)}</div>
      </div>
    </section>
  );
}
