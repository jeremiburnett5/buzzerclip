"use client";
import { useEffect, useRef, useState } from "react";
import type { AlbumClip } from "@/lib/albums";
import { SHOTS } from "@/lib/sports";
import { clock } from "@/lib/types";
import { Full, Pause, Play, Sound, Up } from "./icons";

export const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
export const nameOf = (list: readonly (readonly [string, string])[], id: string) => list.find(([x]) => x === id)?.[1] ?? "";
const CONTROL = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-md hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35";

/** What happened, in a few words, such as "At the rim, fast break". */
export const about = (c: AlbumClip) => [
  ...(c.labels.includes("scoring") ? [c.shot && c.shot !== "unknown" ? nameOf(SHOTS, c.shot) : "Basket"] : []),
  ...(c.labels.includes("turnover") ? [c.turnover && c.turnover !== "unknown" ? `Turnover: ${c.turnover}` : "Turnover"] : []),
  ...(c.labels.includes("fastbreak") ? [c.result && c.result !== "unknown" ? `Fast break: ${c.result}` : "Fast break"] : []),
  ...(c.labels.includes("allowed") ? [c.shot && c.shot !== "unknown" ? `Allowed: ${nameOf(SHOTS, c.shot).toLowerCase()}` : "Points allowed"] : []),
  ...(c.labels.includes("freethrow") ? ["Free throw"] : [])].join(" · ") || "Tagged play";

/** Plays a list of clips one after another, straight from each game's film. */
export function Player({ clips, current, onCurrent, poster }: { poster?: string; clips: AlbumClip[]; current: string | null; onCurrent: (id: string | null) => void }) {
  const video = useRef<HTMLVideoElement>(null), stage = useRef<HTMLDivElement>(null), src = useRef("");
  const [paused, setPaused] = useState(true), [muted, setMuted] = useState(false), [at, setAt] = useState(0);
  const i = clips.findIndex((c) => c.id === current), c = clips[i] as AlbumClip | undefined;
  const latest = useRef({ c, i, clips });
  useEffect(() => { latest.current = { c, i, clips }; });
  // Only a different clip moves the film. Trimming the one playing doesn't start it over.
  useEffect(() => {
    const v = video.current!, { c } = latest.current;
    if (!c) { v.pause(); return; }
    const film = `/media/game/${c.game_id}`;
    if (src.current !== film) { src.current = film; v.src = film; } else { v.currentTime = c.start; v.play().catch(() => {}); }
  }, [current]);
  const step = (by: number) => { const to = clips[(i < 0 ? -1 : i) + by]; if (to) onCurrent(to.id); };
  const tick = () => {
    const v = video.current!, { c, i, clips } = latest.current;
    if (!c || v.seeking) return;
    setAt(v.currentTime);
    if (v.currentTime < c.end && !v.ended) return;
    if (clips[i + 1]) onCurrent(clips[i + 1].id); else v.pause();
  };
  const toggle = () => {
    const v = video.current!;
    if (!c) return step(1);
    if (!v.paused) return v.pause();
    if (v.currentTime >= c.end || v.currentTime < c.start - 0.5) v.currentTime = c.start;
    v.play().catch(() => {});
  };
  return (
    <section ref={stage} aria-label="Album player" className="group/stage overflow-hidden bg-panel max-sm:-mx-4 sm:rounded-lg [&:fullscreen]:flex [&:fullscreen]:flex-col">
      <div className="relative aspect-video bg-black group-[:fullscreen]/stage:aspect-auto group-[:fullscreen]/stage:min-h-0 group-[:fullscreen]/stage:flex-1">
        <video ref={video} poster={poster} playsInline preload="auto" muted={muted} className="absolute inset-0 size-full cursor-pointer object-contain" aria-label={c ? about(c) : "Album"} onClick={toggle}
          onLoadedMetadata={(e) => { const c = latest.current.c; if (c) { e.currentTarget.currentTime = c.start; e.currentTarget.play().catch(() => {}); } }}
          onTimeUpdate={tick} onEnded={tick} onPlay={() => setPaused(false)} onPause={() => setPaused(true)} />
        {!c && <button type="button" disabled={!clips.length} onClick={toggle} className="absolute inset-0 grid cursor-pointer place-items-center disabled:cursor-default">
          {clips.length ? <span className="grid justify-items-center gap-3"><span className="grid size-16 place-items-center rounded-full bg-black/55 ring-1 ring-white/25 [&_svg]:size-7"><Play /></span><span className="font-semibold">Play {count(clips.length, "clip")}</span></span> : <span className="text-dim">No clips in this album yet.</span>}</button>}
      </div>
      <div className="h-1 bg-white/10"><div className="h-full bg-accent-hi" style={{ width: `${c ? Math.min(100, Math.max(0, ((at - c.start) / (c.end - c.start)) * 100)) : 0}%` }} /></div>
      <div className="flex h-14 items-center gap-1 px-1 sm:px-2">
        <button type="button" className={`${CONTROL} [&_svg]:-rotate-90`} aria-label="Previous clip" disabled={i <= 0} onClick={() => step(-1)}><Up /></button>
        <button type="button" className={CONTROL} aria-label={paused ? "Play" : "Pause"} disabled={!clips.length} onClick={toggle}>{paused ? <Play /> : <Pause />}</button>
        <button type="button" className={`${CONTROL} [&_svg]:rotate-90`} aria-label="Next clip" disabled={i >= clips.length - 1} onClick={() => step(1)}><Up /></button>
        <p className="min-w-0 flex-1 truncate px-2 text-sm">{c ? <><span className="stat">{i + 1} of {clips.length}</span><span className="text-dim"> · {c.jersey && `#${c.jersey} · `}{about(c)} · {c.title} {clock(c.t)}</span></> : <span className="text-dim">{count(clips.length, "clip")}</span>}</p>
        <button type="button" className={CONTROL} aria-label={muted ? "Turn sound on" : "Mute"} onClick={() => setMuted(!muted)}><Sound off={muted} /></button>
        <button type="button" className={CONTROL} aria-label="Full screen" onClick={() => {
          if (document.fullscreenElement) return void document.exitFullscreen();
          if (document.fullscreenEnabled) stage.current!.requestFullscreen().catch(() => {});
          else (video.current as HTMLVideoElement & { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen?.();
        }}><Full /></button>
      </div>
    </section>
  );
}
