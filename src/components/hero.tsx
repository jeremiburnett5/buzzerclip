"use client";
import Link from "next/link";
import type { Tile } from "@/lib/sample";
import { AlbumTiles } from "./album-tiles";
import { Phone } from "./devices";
import { ROLES, Segmented, useRole, useStart, type Role } from "./role";
import { SampleReel } from "./sample-reel";

/** Both versions are in the page. The one that isn't picked takes up no room, so the first phone screen stays short. */
function Swap({ children, className = "" }: { children: (role: Role, on: boolean) => React.ReactNode; className?: string }) {
  const { role } = useRole();
  return <div className={className}>{ROLES.map(([r]) => <div key={r} hidden={role !== r} className="min-w-0">{children(r, role === r)}</div>)}</div>;
}

type Props = { page: string; room: string; reel?: string; albums: Tile[]; name: string; line: string };

export function Hero({ page, room, reel, albums, name, line }: Props) {
  const { role, pick } = useRole(), start = useStart();
  const copy = {
    player: { title: "Your kid has the talent. College coaches just haven't seen it.",
      text: "Send the full game. Get a highlight reel with their best plays, their name and music, plus a recruiting page for college coaches.",
      price: "Try your first game free. Finished reels from $9.", go: "Get Their Highlight Reel", see: "See a sample recruiting page", to: page },
    coach: { title: "Know exactly how they score before tipoff.",
      text: "Upload the opponent's full game. Tapd sorts scoring plays, turnovers and fast breaks into albums you can watch with your team.",
      price: "Try your first game free. $349/year for a team.", go: "Scout Our Next Opponent", see: "Open the sample film room", to: room },
  };
  return (
    <section className="relative isolate overflow-hidden bg-[#0a0a0a] lg:min-h-[calc(100svh-4.25rem)]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/athletes/boys-basketball-game-with-crowd-1280.webp" srcSet="/images/athletes/boys-basketball-game-with-crowd-640.webp 640w, /images/athletes/boys-basketball-game-with-crowd-1280.webp 1280w" sizes="100vw" alt="A high school basketball game in front of a crowd" className="hero-shot absolute inset-0 -z-10 size-full object-cover object-[50%_30%]" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(10,10,10,.34)_0%,rgba(10,10,10,.5)_42%,rgba(10,10,10,.88)_100%)]" />
      <div className="wrap grid items-end gap-6 pt-6 pb-8 lg:min-h-[calc(100svh-4.25rem)] lg:grid-cols-[minmax(0,1.15fr)_minmax(16rem,24rem)] lg:gap-12 lg:pt-8 lg:pb-14">
        <div className="max-w-3xl">
          <Segmented label="Using Tapd as" options={ROLES} value={role} onPick={pick} className="max-w-sm bg-[#0a0a0a]/60!" />
          <Swap className="mt-5">{(r, on) => { const c = copy[r], Title = on ? "h1" : "p"; return <>
            <Title className="poster text-[clamp(3.15rem,11vw,6rem)] leading-[0.86] text-balance uppercase">{c.title}</Title>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-[#f6f1ea] md:mt-5 md:text-xl">{c.text}</p>
            <div className="mt-5 flex flex-col gap-x-6 gap-y-1 sm:mt-7 sm:flex-row sm:items-center">
              <Link href={start(r)} data-main={r} className="btn btn-go btn-lg w-full sm:w-auto">{c.go}</Link>
              <Link href={c.to} prefetch={false} className="inline-flex min-h-11 items-center justify-center font-semibold underline underline-offset-4">{c.see}</Link>
            </div>
            <p className="mt-2 text-lg font-semibold sm:mt-4">{c.price}</p>
            <p className="mt-1 text-sm leading-6 text-[#f6f1ea] max-sm:hidden">{r === "coach" ? "Film cut in minutes." : "Highlights ready within an hour."} Live for basketball, girls and boys.</p></>; }}</Swap>
        </div>
        <Swap className="w-full">{(r, on) => r === "player"
          ? <div>
            <Phone className="phone-hero"><SampleReel id={reel} on={on} framed /></Phone>
            <p className="mt-3 text-center text-sm font-semibold">Sample reel made from stock footage.</p>
            <p className="mt-0.5 text-center text-sm text-[#f6f1ea]">{name}. {line}</p>
          </div>
          : <div className="border border-white/20 bg-[#0a0a0a]/85 p-4 sm:p-5">
            <p className="flex items-baseline justify-between gap-3"><span className="poster text-3xl leading-none uppercase">Central High</span><span className="text-sm text-[#f6f1ea]">Sample opponent</span></p>
            <AlbumTiles tiles={albums} className="mt-3" />
          </div>}</Swap>
      </div>
    </section>
  );
}
