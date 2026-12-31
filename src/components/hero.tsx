"use client";
import Link from "next/link";
import { Depth } from "./motion";
import { Photo } from "./photo";
import { ROLES, Segmented, useRole, useStart, type Role } from "./role";
import { SampleReel } from "./sample-reel";

/** Holds both versions in the same spot and fades between them, so nothing below moves. The hidden one can't be read out or tabbed to. */
function Swap({ children, className = "" }: { children: (role: Role, on: boolean) => React.ReactNode; className?: string }) {
  const { role } = useRole();
  return <div className={`grid ${className}`}>{ROLES.map(([r]) => <div key={r} className={`min-w-0 transition-[opacity,visibility] [grid-area:1/1] ${role === r ? "delay-100 duration-300" : "invisible opacity-0 duration-100"}`}>{children(r, role === r)}</div>)}</div>;
}

type Props = { page: string; reel?: string; albums: { name: string; n: number }[]; name: string; line: string };

export function Hero({ page, reel, albums, name, line }: Props) {
  const { role, pick } = useRole(), start = useStart();
  const copy = {
    player: { eyebrow: "Every sport. Every athlete. Every level.", title: "Your kid has the talent. College coaches just haven't seen it.",
      text: "Send Tapd their full game. Get back a highlight reel with their best plays, their name, and music, plus a recruiting page to send to college coaches.",
      go: ["Get Their Highlight Reel", start("player")], more: ["See a Sample Recruiting Page", page], price: "First game free to upload · $9 for one game · $9.92/mo all season" },
    coach: { eyebrow: "Opponent film, sorted and ready to watch.", title: "Know exactly how they score before tipoff.",
      text: "Upload the opponent's full game. Tapd automatically sorts their scoring plays, turnovers, and fast breaks into albums you can watch with your team.",
      go: ["Scout Our Next Opponent", start("coach")], more: ["See the Albums", "#albums"], price: "Single team $349/yr · Full program $699/yr" },
  };
  const card = "flex items-center gap-4 rounded-lg border border-white/10 bg-raise p-3 shadow-2xl shadow-black transition-colors hover:bg-[#25252d]";
  return (
    <section className="overflow-hidden">
      <div className="wrap grid items-center gap-10 pt-6 pb-14 md:pt-10 md:pb-24 lg:min-h-[min(calc(100svh-4rem),58rem)] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14 lg:py-14">
        <div>
          <Segmented label="Using Tapd as" options={ROLES} value={role} onPick={pick} className="max-w-sm" />
          <Swap className="mt-6 md:mt-8">{(r, on) => { const c = copy[r], Title = on ? "h1" : "p"; return <>
            <p className="font-medium text-chalk/80">{c.eyebrow}</p>
            <Title className="poster mt-3 text-[clamp(2.9rem,5vw,5.5rem)] leading-[0.94] text-balance uppercase">{c.title}</Title>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-dim md:mt-6">{c.text}</p>
            <div className="mt-6 flex flex-wrap gap-3 md:mt-8">
              <Link href={c.go[1]} className="btn btn-go btn-lg w-full sm:w-auto">{c.go[0]}</Link>
              <Link href={c.more[1]} className="btn btn-lg w-full sm:w-auto">{c.more[0]}</Link>
            </div>
            <p className="mt-5 text-sm leading-6 text-chalk/75 tabular-nums">{c.price} · <a href="#pricing" className="font-semibold whitespace-nowrap text-chalk underline-offset-4 hover:underline">See plans →</a></p>
            <p className="mt-1 text-sm leading-6 text-chalk/75">Live for basketball. <Link href="/sports" className="font-semibold text-chalk underline underline-offset-4">Early access for every other sport</Link></p></>; }}</Swap>
        </div>
        <Swap>{(r, on) => r === "player"
          ? <div className="relative isolate pb-10">
            <Photo eager deep name="athletes/teen-girls-soccer-team-hugging" alt="Soccer teammates hugging and laughing after a win" at="62% 30%" className="absolute! inset-x-0 top-0 bottom-24 shadow-2xl shadow-black" />
            <Depth by={-14} className="relative mx-auto w-[64%] max-w-[19rem] pt-10 lg:mr-10"><SampleReel id={reel} on={on} /></Depth>
            <Link href={page} className={`${card} relative mx-3 mt-4 sm:mx-auto sm:w-96 lg:mr-0`}>
              <Photo eager name="athlete-portrait" alt="" at="50% 24%" className="size-16 shrink-0 rounded-md" zoom />
              <span className="min-w-0"><span className="block text-lg leading-tight font-semibold">{name}</span><span className="stat mt-1 block text-sm text-dim">{line}</span><span className="mt-0.5 block text-sm text-dim">Sample recruiting page</span></span></Link>
          </div>
          : <div className="relative isolate pb-16">
            <Photo eager deep name="athletes/basketball-coach-encouraging-players" alt="A basketball coach smiling and talking with two players" at="50% 25%" className="aspect-[4/5] shadow-2xl shadow-black sm:aspect-[5/5]" />
            <Depth by={-14} className="absolute inset-x-3 bottom-0 sm:right-auto sm:left-8 sm:w-96"><a href="#albums" className="block rounded-lg border border-white/10 bg-raise p-5 shadow-2xl shadow-black transition-colors hover:bg-[#25252d]">
              <span className="flex items-baseline justify-between gap-3"><span className="text-xl font-semibold">Central High</span><span className="text-sm text-dim">Sample opponent</span></span>
              <span className="mt-3 block divide-y divide-line">{albums.map((a) => <span key={a.name} className="flex justify-between py-2.5 font-medium"><span>{a.name}</span><span className="stat text-[#A78BFA]">{a.n} {a.n === 1 ? "clip" : "clips"}</span></span>)}</span></a></Depth>
          </div>}</Swap>
      </div>
    </section>
  );
}
