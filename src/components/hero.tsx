"use client";
import Link from "next/link";
import { Depth } from "./motion";
import { Photo } from "./photo";
import { Punch } from "./punch";
import { ROLES, Segmented, useRole, useStart, type Role } from "./role";

/** Holds both versions in the same spot and fades between them, so nothing below moves. The hidden one can't be read out or tabbed to. */
function Swap({ children, className = "" }: { children: (role: Role, on: boolean) => React.ReactNode; className?: string }) {
  const { role } = useRole();
  return <div className={`grid ${className}`}>{ROLES.map(([r]) => <div key={r} className={`min-w-0 transition-[opacity,visibility] [grid-area:1/1] ${role === r ? "delay-100 duration-300" : "invisible opacity-0 duration-100"}`}>{children(r, role === r)}</div>)}</div>;
}

type Props = { page: string; film: string; plays: number; score?: number; matches: string; name: string; line: string };

export function Hero({ page, film, plays, score, matches, name, line }: Props) {
  const { role, pick } = useRole(), start = useStart();
  const copy = {
    player: { eyebrow: "College roster spots don't wait for slow film.", title: "Stop letting worse players get recruited before you.",
      text: "**Coaches can't offer what they never see.** Drop in Friday's game, tap your best plays, and have a 16:9 coach reel, a 9:16 social cut, and your live recruiting page ready to send to real college programs __before Saturday morning__.",
      go: ["Build My First Reel ($9)", start("player")], more: ["See Sample Recruiting Page", page], price: "Start for $9 (1 game) · $9.92/mo all season" },
    coach: { eyebrow: "Why are programs still paying up to $4,000 a year for film?", title: "Keep your film room. Cut your Hudl bill in half.",
      text: "Hudl runs **$1,500–$4,000/yr** and still makes staffs wait on breakdowns. Upload from any camera, tag your full roster with keys 1–9, and hand every player their own college reel for __$699/yr__.",
      go: ["Switch Your Program ($699/yr)", start("coach")], more: ["Compare Tapd vs. Hudl", "#compare"], price: "Single team $349/yr · Full program $699/yr · Less than half of Hudl" },
  };
  const badge = "block rounded-lg bg-accent px-4 py-3 shadow-xl shadow-black transition-[translate,background-color] duration-300 ease-out group-hover:-translate-y-1.5 hover:bg-accent-hi";
  return (
    <section className="overflow-hidden">
      <div className="wrap grid items-center gap-9 pt-8 pb-14 md:gap-12 md:pt-10 md:pb-24 lg:min-h-[min(calc(100svh-4rem),58rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14 lg:py-14">
        <div>
          <Segmented label="Using Tapd as" options={ROLES} value={role} onPick={pick} className="max-w-sm" />
          <Swap className="mt-7 md:mt-8">{(r, on) => { const c = copy[r], Title = on ? "h1" : "p"; return <>
            <p className="max-w-lg leading-relaxed font-medium text-chalk/80">{c.eyebrow}</p>
            <Title className="poster mt-4 text-[clamp(3.5rem,6vw,6.5rem)] leading-[0.92] text-balance uppercase">{c.title}</Title>
            <p className="mt-5 max-w-xl text-lg md:mt-7 leading-relaxed text-dim"><Punch>{c.text}</Punch></p>
            <div className="mt-7 flex flex-wrap gap-3 md:mt-8 sm:flex-nowrap lg:flex-wrap xl:flex-nowrap">
              <Link href={c.go[1]} className="btn btn-go btn-lg w-full sm:w-auto lg:px-5 lg:text-base">{c.go[0]}</Link>
              <Link href={c.more[1]} className="btn btn-lg w-full sm:w-auto lg:px-5 lg:text-base">{c.more[0]}</Link>
            </div>
            <p className="mt-5 text-[0.8125rem] leading-6 tracking-[-0.01em] text-chalk/75 tabular-nums sm:text-sm lg:whitespace-nowrap">{c.price} · <a href="#pricing" className="font-semibold whitespace-nowrap text-chalk underline-offset-4 hover:underline">See plans →</a></p></>; }}</Swap>
        </div>
        <div className="group relative isolate min-w-0 pb-16 sm:px-8 sm:pb-14">
          <div aria-hidden className="absolute -inset-x-10 inset-y-0 -z-10 bg-[radial-gradient(closest-side,rgba(124,58,237,0.16),transparent)]" />
          <Photo eager deep name="hero-dunk" alt="A player hanging from the rim after a dunk" at="50% 9%" className="aspect-[4/5] shadow-2xl shadow-black sm:aspect-[5/4]" />
          <Depth by={30} className="absolute top-[34%] right-3 sm:right-0"><Swap className="justify-items-end">{(r) => r === "coach"
            ? <a href="#pricing" className={badge}><span className="num text-3xl leading-none tracking-[-0.02em]">$699<span className="text-base">/yr</span></span><span className="block text-sm font-semibold">Whole roster</span></a>
            : score ? <Link href={matches} className={badge}><span className="num text-3xl leading-none tracking-[-0.02em]">{score}<span className="text-base">/100</span></span><span className="block text-sm font-semibold">Match</span></Link> : null}</Swap></Depth>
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
