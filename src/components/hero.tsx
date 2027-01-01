"use client";
import Link from "next/link";
import { Phone } from "./devices";
import { ROLES, Segmented, useRole, useStart, type Role } from "./role";
import { SampleReel } from "./sample-reel";

function Swap({ children, className = "" }: { children: (role: Role, on: boolean) => React.ReactNode; className?: string }) {
  const { role } = useRole();
  return <div className={`grid ${className}`}>{ROLES.map(([r]) => <div key={r} className={`min-w-0 transition-[opacity,visibility] [grid-area:1/1] ${role === r ? "delay-100 duration-300" : "invisible opacity-0 duration-100"}`}>{children(r, role === r)}</div>)}</div>;
}

type Props = { page: string; reel?: string; albums: { name: string; n: number }[]; name: string; line: string };

export function Hero({ page, reel, albums, name, line }: Props) {
  const { role, pick } = useRole(), start = useStart();
  const copy = {
    player: { title: "Your kid has the talent. College coaches just haven't seen it.",
      text: "Send the full game. Get a highlight reel with their best plays, their name and music, plus a recruiting page for college coaches.",
      price: "First game free to upload. $9 for one game. $9.92/mo all season." },
    coach: { title: "Know exactly how they score before tipoff.",
      text: "Upload the opponent's full game. Tapd sorts scoring plays, turnovers and fast breaks into albums you can watch with your team.",
      price: "Single team $349/yr. Full program $699/yr." },
  };
  return (
    <section className="relative isolate min-h-[calc(100svh-4.25rem)] overflow-hidden bg-[#0a0a0a]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/athletes/boys-basketball-game-with-crowd-1280.webp" srcSet="/images/athletes/boys-basketball-game-with-crowd-640.webp 640w, /images/athletes/boys-basketball-game-with-crowd-1280.webp 1280w" sizes="100vw" alt="A high school basketball game in front of a crowd" className="hero-shot absolute inset-0 -z-10 size-full object-cover object-[50%_30%]" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(10,10,10,.42)_0%,rgba(10,10,10,.62)_42%,rgba(10,10,10,.94)_100%)]" />
      <div className="wrap grid items-end gap-6 pt-6 pb-8 lg:min-h-[calc(100svh-4.25rem)] lg:grid-cols-[minmax(0,1.15fr)_minmax(16rem,22rem)] lg:gap-12 lg:pt-8 lg:pb-14">
        <div className="max-w-3xl">
          <Segmented label="Using Tapd as" options={ROLES} value={role} onPick={pick} className="max-w-sm" />
          <Swap className="mt-5">{(r, on) => { const c = copy[r], Title = on ? "h1" : "p"; return <>
            <Title className="poster text-[clamp(3.15rem,11vw,6rem)] leading-[0.86] text-balance uppercase">{c.title}</Title>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-[#f6f1ea] md:mt-5 md:text-xl">{c.text}</p>
            <p className="mt-3 text-sm leading-6 text-[#f6f1ea] tabular-nums md:mt-4">{c.price} <a href="/pricing" className="font-semibold whitespace-nowrap underline underline-offset-4">See plans</a></p>
            <p className="mt-1 text-sm leading-6 text-[#f6f1ea]">{r === "coach" ? "Film cut in minutes." : "Highlights ready within an hour."} Live for basketball. <Link href="/sports" className="font-semibold underline underline-offset-4">Early access for every other sport</Link></p></>; }}</Swap>
          <div className="mt-5 flex flex-col gap-3 sm:mt-7 sm:flex-row">
            <Link href={start("player")} className="btn btn-go btn-lg w-full sm:w-auto">Get Their Highlight Reel</Link>
            <Link href={start("coach")} className="btn btn-lg w-full border-white/70 bg-white/10 text-white sm:w-auto">Scout Our Next Opponent</Link>
          </div>
          <p className="mt-4 text-sm"><Link href={page} className="font-semibold underline underline-offset-4">See a sample recruiting page</Link><span className="text-[#f6f1ea]"> · </span><a href="#albums" className="font-semibold underline underline-offset-4">See the albums</a></p>
        </div>
        <Swap>{(r, on) => r === "player"
          ? <div className="justify-self-center lg:justify-self-end">
            <p className="mb-3 text-center text-sm font-semibold">Sample reel{reel ? " with music" : ""}</p>
            <Phone className="phone-hero"><SampleReel id={reel} on={on} framed /></Phone>
            <p className="mt-1 text-center text-sm text-[#f6f1ea]">{name}. {line}</p>
          </div>
          : <div className="w-full max-w-sm justify-self-center border border-white/20 bg-[#0a0a0a]/80 p-5 lg:justify-self-end">
            <p className="flex items-baseline justify-between gap-3"><span className="text-xl font-semibold">Central High</span><span className="text-sm text-[#f6f1ea]">Sample opponent</span></p>
            <ul className="mt-3 divide-y divide-white/15">{albums.map((a) => <li key={a.name} className="flex justify-between py-2.5 font-medium"><span>{a.name}</span><span className="stat text-[#ff4d1a]">{a.n} {a.n === 1 ? "clip" : "clips"}</span></li>)}</ul>
          </div>}</Swap>
      </div>
    </section>
  );
}
