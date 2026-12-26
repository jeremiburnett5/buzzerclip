const STEPS = [
  ["Upload any game film", "Drop in a Hudl export, camcorder file, or iPhone video—or record live from the sideline."],
  ["Tap the plays", "Tap on screen or hit keys 1–9 as you watch. Tapd reaches back automatically and cuts both 16:9 coach reels and 9:16 social clips."],
  ["Send to matching coaches", "Publish your recruiting page with GPA and measurables, then send short, film-first emails to college programs that actually fit."],
];

export function HowItWorks() {
  return (
    <section id="how" aria-labelledby="how-title" className="bg-ink">
      <div className="wrap pb-24 lg:pb-28">
        <h2 id="how-title" className="display text-5xl sm:text-6xl">How it works</h2>
        <ol className="mt-10 grid gap-4 lg:grid-cols-3 lg:gap-5">{STEPS.map(([title, text], i) => <li key={title} className="rounded-2xl border border-white/10 bg-panel p-6 sm:p-8">
          <h3 className="flex items-baseline gap-3 text-xl leading-tight font-semibold sm:text-2xl"><span className="num text-3xl leading-none text-accent-hi sm:text-4xl">0{i + 1}</span>{title}</h3>
          <p className="mt-4 text-lg leading-relaxed text-dim">{text}</p></li>)}</ol>
      </div>
    </section>
  );
}

const QUESTIONS = [
  ["Does Tapd work with Hudl exports and iPhone videos?", "Yes. Upload any standard MP4 or MOV from Hudl, a gym camera, or your phone—or record live from the sideline."],
  ["Do I need any video editing experience?", "None. You just tap when a good play happens. Tapd grabs the seconds before and after, adds your intro card, and builds both your 16:9 coach reel and 9:16 social reel automatically."],
  ["Does Tapd guarantee a college scholarship or offer?", "No software can promise an offer, and you should avoid anyone who says they can. Tapd puts your film, grades, and measurables in front of realistic college staffs fast, in the exact format coaches watch."],
  ["How do cancellations and the First-Reel Guarantee work?", "Cancel any subscription anytime in one click. If your first reel isn't worth sending to a college coach, request a full refund in one click."],
];

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="bg-band">
      <div className="wrap py-24 lg:py-28">
        <h2 id="faq-title" className="display text-5xl sm:text-6xl">Common questions</h2>
        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:gap-5">{QUESTIONS.map(([q, a]) => <article key={q} className="rounded-2xl border border-white/10 bg-panel p-6 sm:p-8">
          <h3 className="text-xl leading-snug font-semibold text-balance">{q}</h3>
          <p className="mt-3 text-lg leading-relaxed text-dim">{a}</p></article>)}</div>
      </div>
    </section>
  );
}
