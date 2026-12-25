import Link from "next/link";
import { Arrow } from "@/components/icons";
import { Logo } from "@/components/logo";
import { Pricing } from "@/components/pricing";
import { Showcase } from "@/components/showcase";

export const dynamic = "force-dynamic";

const DOORS = [
  { href: "/athlete", title: "Athlete & Parent", text: "Upload one game, get reels to send and a list of colleges to send them to.", cta: "Build a profile" },
  { href: "/dashboard", title: "Coach Film Room", text: "Run the whole roster. Record or upload, tag by jersey, break down every player.", cta: "Open the film room" },
];

export default function Landing() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
      <header className="sticky top-0 z-10 -mx-4 border-b border-line bg-ink px-4 sm:-mx-6 sm:px-6">
        <div className="flex h-14 items-center justify-between gap-4">
          <Link href="/" aria-label="Tapd home"><Logo /></Link>
          <nav className="flex items-center gap-3 text-sm font-semibold min-[420px]:gap-4 sm:gap-8 sm:text-base">
            <a href="#film-room" className="hidden py-3 text-dim hover:text-chalk min-[360px]:block">Film Room</a>
            <a href="#pricing" className="py-3 text-dim hover:text-chalk">Pricing</a>
            <Link href="/dashboard" className="btn btn-go btn-sm">Open App</Link>
          </nav>
        </div>
      </header>
      <main>
        <section className="py-16 sm:py-24">
          <h1 className="font-display text-[clamp(3.75rem,13vw,10rem)] leading-[0.86] font-bold uppercase">Tap the play.<br />Send the reel.</h1>
          <p className="mt-8 max-w-2xl text-xl text-dim">Tapd turns basketball game film into a coach reel, a social reel and a list of colleges that fit.</p>
          <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-2">
            {DOORS.map((d, i) => <Link key={d.href} href={d.href} className={`group flex min-h-56 flex-col rounded-md border p-6 transition-colors sm:p-8 ${i ? "border-line bg-panel hover:border-dim" : "border-accent bg-accent hover:border-accent-hi"}`}>
              <h2 className="font-display text-4xl leading-none font-bold">{d.title}</h2>
              <p className={`mt-3 max-w-md text-lg ${i ? "text-dim" : "text-white"}`}>{d.text}</p>
              <span className="mt-auto flex items-center gap-2 pt-8 font-semibold">{d.cta}<Arrow /></span></Link>)}
          </div>
        </section>
        <Showcase />
        <Pricing />
      </main>
      <footer className="flex items-center justify-between gap-4 border-t border-line py-8 text-sm text-dim"><Logo /><span>Built for high school and AAU hoops.</span></footer>
    </div>
  );
}
