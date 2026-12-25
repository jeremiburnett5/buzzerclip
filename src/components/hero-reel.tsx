"use client";
import { useEffect, useRef, useState } from "react";
import { clock, playType, type ReelClip } from "@/lib/types";
import { Play } from "./icons";
import { Slide } from "./motion";

/** The sample player's real coach reel. Pills jump to a play in it. */
export function HeroReel({ reelId, clips, player }: { reelId: string; clips: ReelClip[]; player: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const v = video.current;
    // The first frame worth seeing is after the intro card.
    if (v && !matchMedia("(prefers-reduced-motion: reduce)").matches) { v.currentTime = clips[0]?.at ?? 0; v.play().catch(() => {}); }
  }, [clips]);
  const cur = clips.findLast((c) => now >= c.at);
  const toggle = () => { const v = video.current!; if (v.paused) v.play().catch(() => {}); else v.pause(); };
  return (
    <div>
      <div className="relative overflow-hidden rounded-xl bg-black shadow-2xl shadow-black">
        <video ref={video} muted loop playsInline preload="metadata" poster={`/media/reel/${reelId}?poster`} src={`/media/reel/${reelId}`} aria-label={`${player}'s sample coach reel`}
          className="block aspect-video w-full cursor-pointer" onClick={toggle} onPlay={() => setOn(true)} onPause={() => setOn(false)} onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)} />
        {!on && <button onClick={toggle} aria-label="Play the sample reel" className="absolute inset-0 m-auto grid size-20 cursor-pointer place-items-center rounded-full bg-accent text-white transition-colors hover:bg-accent-hi [&_svg]:size-8"><Play /></button>}
      </div>
      <div className="relative z-10 -mt-5 flex flex-wrap gap-1.5 px-2 sm:gap-2 sm:px-6" role="group" aria-label="Jump to a play">
        {clips.slice(0, 4).map((c, i) => <button key={c.idx} aria-pressed={cur?.idx === c.idx} onClick={() => { const v = video.current!; v.currentTime = c.at + 0.05; v.play().catch(() => {}); }}
          className={`relative isolate h-10 cursor-pointer items-center gap-2 rounded-full bg-raise px-3 text-sm font-semibold sm:px-4 sm:text-base shadow-lg shadow-black/60 transition-colors hover:bg-[#2a2a33] ${i > 2 ? "hidden sm:inline-flex" : "inline-flex"}`}>
          {cur?.idx === c.idx && <Slide group="hero-play" className="rounded-full bg-accent" />}{playType(c.type).label}<span className="stat text-sm text-white/75">{clock(c.at)}</span></button>)}
      </div>
    </div>
  );
}
