const QUESTIONS = [
  ["Does Tapd work with Hudl exports and iPhone videos?", "Yes. Upload an MP4 or MOV from Hudl, a gym camera or your phone, or record live."],
  ["Do I need any video editing experience?", "None. Tap when a play happens. Tapd cuts the clip, adds your intro card and builds both reels."],
  ["Does Tapd guarantee a college scholarship or offer?", "No, and be wary of anyone who does. Tapd puts your film, grades and measurables in front of realistic programs, fast."],
  ["How do cancellations and the First-Reel Guarantee work?", "Cancel in one click. If your first reel isn't worth sending to a coach, get a full refund in one click."],
];

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="bg-band">
      <div className="wrap py-14 md:py-24 lg:py-28">
        <h2 id="faq-title" className="display text-4xl sm:text-5xl">Common questions</h2>
        <div className="mt-8 grid gap-3 md:mt-12 md:gap-4 md:grid-cols-2 lg:gap-5">{QUESTIONS.map(([q, a]) => <article key={q} className="rounded-lg border border-white/10 bg-panel p-5 sm:p-8">
          <h3 className="text-xl leading-snug font-semibold text-balance">{q}</h3>
          <p className="mt-2 leading-relaxed sm:mt-3 sm:text-lg text-dim">{a}</p></article>)}</div>
      </div>
    </section>
  );
}
