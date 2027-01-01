"use client";
import { useEffect, useRef, useState } from "react";
import { Play } from "./icons";

/** The made-up player's finished vertical reel. Nothing downloads until someone presses play. Shows a still where the sample team isn't set up. */
export function SampleReel({ id, on = true, className = "", framed }: { id?: string; on?: boolean; className?: string; framed?: boolean }) {
  const video = useRef<HTMLVideoElement>(null), [begun, setBegun] = useState(false);
  useEffect(() => { if (!on) video.current?.pause(); }, [on]);
  return (
    <figure className={`overflow-hidden bg-black ${framed ? "" : "rounded-2xl border border-white/20 shadow-2xl shadow-black"} ${className}`}>
      {id ? <div className="relative"><video ref={video} controls={begun} onPlay={() => setBegun(true)} playsInline preload="none" poster="/images/sample-reel.webp" src={`/media/reel/${id}`} aria-label="Sample highlight reel with play labels, a name tag and music" className="aspect-[9/16] w-full bg-black object-cover" />
        {!begun && <button type="button" aria-label="Play the sample reel" onClick={() => { setBegun(true); video.current?.play().catch(() => {}); }} className="group/play absolute inset-0 grid cursor-pointer place-items-center"><span className="grid size-16 place-items-center rounded-full bg-accent text-white shadow-xl shadow-black/60 transition-colors group-hover/play:bg-accent-hi [&_svg]:size-7"><Play /></span></button>}</div>
        // eslint-disable-next-line @next/next/no-img-element
        : <img src="/images/sample-reel.webp" alt="A frame from a finished highlight reel, with the play and the player's name on screen" className="aspect-[9/16] w-full object-cover" />}
      {!framed && <figcaption className="px-3 py-2.5 text-center text-sm font-semibold">Sample reel{id && <span className="font-normal text-dim"> with music</span>}</figcaption>}
    </figure>
  );
}
