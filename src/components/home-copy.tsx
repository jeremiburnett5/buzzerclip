const QUESTIONS = [
  ["Can we switch mid-season if our school already uses Hudl?", "Yes. Export any game MP4 from Hudl and drop it into Tapd. Players don't need a school plan to start."],
  ["What does a college coach see when they open my link?", "Clean 16:9 game film first, then your height, position, class year, GPA, and coach references on one fast page. There's no login. No one can promise a coach will open it, but nothing is in the way when they do."],
  ["Do I need video editing experience or a special gym camera?", "No. Upload from an iPhone, camcorder, or Hudl file and tap when plays happen. Tapd renders both your 16:9 coach reel and 9:16 social cut."],
  ["What if my player isn't a high-major D1 recruit?", "Most programs aren't high-major. Tapd scores fit across 1,300+ programs in D1, D2, D3, NAIA, and JUCO, so you spend time on staffs that recruit your profile."],
  ["Does Tapd guarantee a college scholarship or offer?", "No, and avoid anyone who claims they can. Tapd gets your best film, grades, and measurables ready to send, fast."],
  ["How do cancellations and the First-Reel Guarantee work?", "Cancel any time from your Billing page, with no contracts. If your first reel isn't worth sending to a coach, click Request First-Reel Refund there within 7 days of buying your first player plan for a full refund."],
];

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="bg-band">
      <div className="wrap py-14 md:py-24 lg:py-28">
        <h2 id="faq-title" className="display">Questions players, parents, and coaches ask before switching.</h2>
        <div className="mt-8 grid gap-3 md:mt-12 md:gap-4 md:grid-cols-2 lg:gap-5">{QUESTIONS.map(([q, a]) => <article key={q} className="rounded-lg border border-white/10 bg-panel p-5 sm:p-8">
          <h3 className="text-xl leading-snug font-semibold text-balance">{q}</h3>
          <p className="mt-2 leading-relaxed sm:mt-3 sm:text-lg text-dim">{a}</p></article>)}</div>
      </div>
    </section>
  );
}
