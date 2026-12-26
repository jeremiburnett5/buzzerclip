const QUESTIONS = [
  ["Does Tapd work with Hudl exports and iPhone videos?", "Yes. Upload any standard MP4 or MOV from Hudl, a gym camera, or your phone—or record live from the sideline."],
  ["Do I need any video editing experience?", "None. You just tap when a good play happens. Tapd grabs the seconds before and after, adds your intro card, and builds both your 16:9 coach reel and 9:16 social reel automatically."],
  ["Does Tapd guarantee a college scholarship or offer?", "No software can promise an offer, and you should avoid anyone who says they can. Tapd puts your film, grades, and measurables in front of realistic college staffs fast, in the exact format coaches watch."],
  ["How do cancellations and the First-Reel Guarantee work?", "Cancel any subscription anytime in one click. If your first reel isn't worth sending to a college coach, request a full refund in one click."],
];

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="bg-band">
      <div className="wrap py-24 lg:py-32">
        <h2 id="faq-title" className="display text-4xl sm:text-5xl">Common questions</h2>
        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:gap-5">{QUESTIONS.map(([q, a]) => <article key={q} className="rounded-lg border border-white/10 bg-panel p-6 sm:p-8">
          <h3 className="text-xl leading-snug font-semibold text-balance">{q}</h3>
          <p className="mt-3 text-lg leading-relaxed text-dim">{a}</p></article>)}</div>
      </div>
    </section>
  );
}
