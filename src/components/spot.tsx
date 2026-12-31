"use client";
import { useEffect, useRef, useState } from "react";
import { clock } from "@/lib/types";

export type Spot = { t: number; x: number; y: number };

/** The film's own frame inside a 16:9 box, whatever its shape, so a tap lands on the same spot in the picture. */
export const FilmFrame = ({ width, height, children, ...rest }: { width: number; height: number } & React.ComponentProps<"div">) =>
  <div className="relative grid aspect-video place-items-center overflow-hidden rounded-md bg-black"><div {...rest} className={`relative ${width / height > 16 / 9 ? "w-full" : "h-full"} ${rest.className ?? ""}`} style={{ aspectRatio: `${width}/${height}` }}>{children}</div></div>;

/** One still frame with a circle on the player. Tapping the frame moves the circle there. */
export function SpotPicker({ src, width, height, at, around, start, end, on, onChange }:
  { src: string; width: number; height: number; at: Spot | null; around: number; start: number; end: number; on: boolean; onChange: (s: Spot | null) => void }) {
  const video = useRef<HTMLVideoElement>(null), [t, setT] = useState(at?.t ?? Math.min(end, Math.max(start, around)));
  useEffect(() => { const v = video.current; if (v && v.readyState > 0) v.currentTime = t; }, [t]);
  const step = (by: number) => setT(Math.min(end, Math.max(start, t + by))), here = at && Math.abs(at.t - t) < 0.05;
  return (
    <div className="grid gap-2">
      <FilmFrame width={width} height={height} className="cursor-crosshair touch-manipulation" role="button" aria-label="Tap the player to circle them"
        onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); onChange({ t, x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }); }}>
        <video ref={video} src={src} muted playsInline preload="auto" className="absolute inset-0 size-full" onLoadedMetadata={(e) => { e.currentTarget.currentTime = t; }} />
        {here && <span className={`pointer-events-none absolute aspect-square -translate-1/2 rounded-full border-3 shadow-[0_0_0_2px_rgba(0,0,0,0.6),inset_0_0_0_2px_rgba(0,0,0,0.6)] ${on ? "border-accent-hi" : "border-dashed border-white/80"}`}
          style={{ left: `${at.x * 100}%`, top: `${at.y * 100}%`, [width > height ? "height" : "width"]: "26%" }} />}
      </FilmFrame>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-sm" onClick={() => step(-0.5)} disabled={t <= start}>Earlier</button>
        <button type="button" className="btn btn-sm" onClick={() => step(0.5)} disabled={t >= end}>Later</button>
        {on ? <button type="button" className="btn btn-sm" onClick={() => onChange(null)}>Remove circle</button> : here && <button type="button" className="btn btn-sm" onClick={() => onChange({ ...at, t })}>Use this circle</button>}
        <p className="basis-full text-sm text-dim" role="status">{on && at ? `The reel freezes for a second at ${clock(at.t)} with a circle on this spot. Tap to move it.` : "Tap the player. The reel freezes there for a second with a circle around them."}</p>
      </div>
    </div>
  );
}
