"use client";
import Link from "next/link";
import { Depth } from "./motion";
import { Photo } from "./photo";
import { Segmented, useRole, type Role } from "./role";

const ROLES = [["player", "Player / Parent"], ["coach", "Coach / Team"]] as const;

/** Holds both versions in the same spot and fades between them, so nothing below moves. The hidden one can't be read out or tabbed to. */
function Swap({ children, className = "" }: { children: (role: Role, on: boolean) => React.ReactNode; className?: string }) {
  const { role } = useRole();
  return <div className={`grid ${className}`}>{ROLES.map(([r]) => <div key={r} className={`min-w-0 transition-[opacity,visibility] [grid-area:1/1] ${role === r ? "delay-100 duration-300" : "invisible opacity-0 duration-100"}`}>{children(r, role === r)}</div>)}</div>;
}

type Props = { page: string; film: string; plays: number; score?: number; matches: string; name: string; line: string };

export function Hero({ page, film, plays, score, matches, name, line }: Props) {
  const { role, pick } = useRole();
  const copy = {
    player: { eyebrow: "While other players wait days for film, yours is already in a coach's inbox.", title: "From game film to college coaches in minutes.",
      lead: "Your coach doesn't have to buy Hudl.", text: "Recruiting agencies can charge $2,000+. Editors can charge $150 a game. Upload your film, tap the plays, and leave with your coach reel, 9:16 social cut, recruiting page, and matched college programs tonight.",
      go: ["Build My First Reel Now", "/athlete?new"], more: ["View Sample Recruiting Page", page] },
    coach: { eyebrow: "Less than half the price of Hudl. Zero sales calls.", title: "The full team film room for $699 a year.",
      lead: "Stop paying $1,500–$4,000/year for Hudl and waiting on film breakdowns.", text: "Upload any game or record live from the sideline, tag with keys 1–9 by jersey, and hand every player on your roster their own highlight reels automatically.",
      go: ["Open Coach Film Room", "/dashboard?role=coach"], more: ["Compare Tapd vs. Hudl", "#compare"] },
  };
  const tag = "flex items-center gap-2.5 rounded-lg border border-white/10 bg-raise px-4 py-3 text-sm font-semibold whitespace-nowrap shadow-xl shadow-black transition-transform duration-300 ease-out group-hover:-translate-y-1";
  const badge = "block rounded-lg bg-accent px-4 py-3 shadow-xl shadow-black transition-[translate,background-color] duration-300 ease-out group-hover:-translate-y-1.5 hover:bg-accent-hi";
  return (
    <section className="glow overflow-hidden">
      <div className="wrap grid items-center gap-12 pt-10 pb-24 lg:min-h-[min(calc(100svh-4rem),58rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14 lg:py-14">
        <div>
          <Segmented label="Using Tapd as" options={ROLES} value={role} onPick={pick} className="max-w-sm" />
          <Swap className="mt-8">{(r, on) => { const c = copy[r], Title = on ? "h1" : "p"; return <>
            <p className="max-w-lg text-xs leading-relaxed font-semibold tracking-[0.14em] text-accent-hi uppercase sm:text-sm">{c.eyebrow}</p>
            <Title className="display mt-5 text-[clamp(3.5rem,6vw,6.5rem)]">{c.title}</Title>
            <p className="mt-7 max-w-xl text-lg leading-relaxed text-dim"><b className="font-semibold text-chalk">{c.lead}</b> {c.text}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href={c.go[1]} className="btn btn-go btn-lg">{c.go[0]}</Link>
              <Link href={c.more[1]} className="btn btn-lg">{c.more[0]}</Link>
            </div></>; }}</Swap>
        </div>
        <div className="group relative isolate min-w-0 pt-5 pb-16 sm:px-8 sm:pb-14">
          <div aria-hidden className="absolute -inset-x-10 inset-y-0 -z-10 bg-[radial-gradient(closest-side,rgba(124,58,237,0.38),transparent)]" />
          <Photo eager deep name="hero-dunk" alt="A player hanging from the rim after a dunk" at="50% 9%" className="aspect-[4/5] shadow-2xl shadow-black sm:aspect-[5/4]" />
          <Depth by={14} className="absolute top-0 left-3 sm:left-0"><Swap className="justify-items-start">{(r) =>
            <p className={tag}><span className="size-2 rounded-full bg-accent-hi" />{r === "player" ? <span><span className="stat">16:9 + 9:16</span> Export Ready</span> : <span>Keys <span className="stat">1–9</span> tag by jersey</span>}</p>}</Swap></Depth>
          <Depth by={30} className="absolute top-[34%] right-3 sm:right-0"><Swap className="justify-items-end">{(r) => r === "coach"
            ? <a href="#pricing" className={badge}><span className="num text-4xl leading-none">$699<span className="text-xl">/yr</span></span><span className="block text-sm font-semibold">Whole roster</span></a>
            : score ? <Link href={matches} className={badge}><span className="num text-4xl leading-none">{score}<span className="text-xl">/100</span></span><span className="block text-sm font-semibold">Match</span></Link> : null}</Swap></Depth>
          <Depth by={-18} className="absolute inset-x-3 bottom-0 sm:right-auto sm:left-16 sm:w-[25rem]"><Swap>{(r) =>
            <Link href={r === "player" ? page : film} className="flex items-center gap-4 rounded-lg border border-white/10 bg-raise p-3 shadow-2xl shadow-black transition-[translate,background-color] duration-300 ease-out group-hover:-translate-y-1 hover:bg-[#25252d] sm:gap-5 sm:p-4">
              {r === "player" ? <Photo eager name="athlete-portrait" alt="" at="50% 24%" className="size-20 shrink-0 rounded-md sm:size-24" zoom /> : <Photo eager name="film-room" alt="" at="50% 30%" className="size-20 shrink-0 rounded-md sm:size-24" />}
              <span className="min-w-0"><span className="block text-xl leading-tight font-semibold">{r === "player" ? name : "Team film room"}</span>
                <span className="stat mt-1.5 block text-sm text-dim">{r === "player" ? line : plays ? `${plays} plays tagged` : "Every play by jersey"}</span>
                <span className="mt-1.5 block text-sm text-dim">{r === "player" ? "Sample recruiting page" : "Sample game"}</span></span></Link>}</Swap></Depth>
        </div>
      </div>
    </section>
  );
}
