"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { clock, playType, type ReelClip, type ReelKind } from "@/lib/types";
import { Play } from "./icons";
import { Slide } from "./motion";

export type PublicCut = { id: string; kind: ReelKind; duration: number; clips: ReelClip[] };
const TABS = { coach: "16:9 Coach Reel", social: "9:16 Social Reel" };

/** The page's two columns: the reels on the left, and a rail with every play in the one showing.
 * `summary` and `about` sit under the video, `aside` under the plays. On a phone, `about` goes last.
 * Logs the open once per tab, then real seconds played (skipping ahead doesn't count). */
export function PublicReel({ playerId, reels, preview, campaign, summary, about, aside }: {
  playerId: string; reels: PublicCut[]; preview: boolean; campaign?: string; summary: ReactNode; about: ReactNode; aside: ReactNode;
}) {
  const video = useRef<HTMLVideoElement>(null), tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const [on, setOn] = useState(0);
  const [now, setNow] = useState(0);
  const view = useRef<Promise<string | null> | null>(null);
  const seen = useRef({ total: 0, last: 0, sent: 0 });

  useEffect(() => {
    if (preview || view.current) return;
    const key = `tapd-view-${playerId}-${campaign ?? ""}`;
    const old = sessionStorage.getItem(key);
    view.current = old ? Promise.resolve(old) : fetch("/api/views", { method: "POST", body: JSON.stringify({ player_id: playerId, campaign }) })
      .then((r) => r.json()).then((j) => { if (j.id) sessionStorage.setItem(key, j.id); return j.id ?? null; }).catch(() => null);
  }, [playerId, preview, campaign]);

  const send = async () => {
    const s = seen.current;
    if (preview || s.total < 3 || s.total === s.sent) return;
    s.sent = s.total;
    const id = await view.current;
    if (id) navigator.sendBeacon("/api/views", JSON.stringify({ id, seconds: Math.round(s.total) }));
  };
  const reel = reels[on], clips = reel?.clips ?? [];
  const show = (i: number) => { if (i === on) return; send(); seen.current.last = 0; setNow(0); setOn(i); };
  // The opponent only helps once there is more than one game.
  const games = new Set(clips.map((c) => c.title)).size > 1;
  const cur = now > 0 ? clips.findLast((c) => now >= c.at) : undefined;
  const jump = (c: ReelClip) => {
    const v = video.current!;
    v.currentTime = c.at + 0.02; setNow(c.at + 0.02);
    v.play().catch(() => {});
    v.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const rail = !!clips.length || !!aside;
  return (
    <div className={`grid grid-cols-[minmax(0,1fr)] gap-6 ${rail ? "lg:grid-cols-[minmax(0,1.55fr)_380px]" : ""}`}>
      <div className="max-lg:contents lg:grid lg:min-w-0 lg:content-start lg:gap-5">
        <section aria-label="Highlight reel" className="grid min-w-0 gap-3">
          {reel ? <>
            <div className="flex items-center justify-between gap-3">
              <div role="tablist" aria-label="Reel format" className="flex min-w-0 rounded-lg border border-white/10 bg-panel p-1">
                {reels.map((r, i) => <button key={r.id} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`reel-tab-${r.kind}`} aria-selected={on === i} aria-controls="reel-stage" tabIndex={on === i ? 0 : -1}
                  onClick={() => show(i)} onKeyDown={(e) => { if (reels.length < 2 || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return; e.preventDefault(); show(1 - i); tabs.current[1 - i]?.focus(); }}
                  className="relative isolate h-11 cursor-pointer rounded-md px-3 text-sm font-semibold whitespace-nowrap text-chalk/75 transition-colors hover:text-chalk aria-selected:text-[#0a0a0a] sm:px-4">
                  {on === i && <Slide group="public-reel" className="rounded-md bg-accent" />}{TABS[r.kind]}</button>)}
              </div>
              <span className="num shrink-0 rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1 text-sm" aria-label={`Length ${clock(reel.duration)}`}>{clock(reel.duration)}</span>
            </div>
            <div id="reel-stage" role="tabpanel" aria-labelledby={`reel-tab-${reel.kind}`} className="relative overflow-hidden rounded-xl border border-white/10 bg-panel shadow-2xl shadow-black/60">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {reel.kind === "social" && <img src={`/media/reel/${reel.id}?poster`} alt="" className="absolute inset-0 size-full scale-110 object-cover opacity-30 blur-2xl" />}
              <video key={reel.id} ref={video} controls playsInline preload="metadata" poster={`/media/reel/${reel.id}?poster`} src={`/media/reel/${reel.id}`}
                className={`relative mx-auto scroll-my-4 ${reel.kind === "coach" ? "aspect-video max-h-[calc(100dvh-2rem)] w-full" : "aspect-[9/16] h-[min(78dvh,44rem)] max-w-full"}`}
                onTimeUpdate={(e) => {
                  const s = seen.current, t = e.currentTarget.currentTime, d = t - s.last;
                  if (d > 0 && d < 1.5) s.total += d;
                  s.last = t; setNow(t);
                  if ((s.total >= 3 && !s.sent) || s.total - s.sent >= 5) send();
                }} onPause={send} onEnded={send} />
            </div>
          </> : <div className="relative grid aspect-video place-items-center overflow-hidden rounded-xl border border-white/10 bg-panel">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/film-room.jpg" alt="" className="absolute inset-0 size-full object-cover opacity-25" /><p className="relative text-xl font-semibold">Highlight reel coming soon</p></div>}
          {summary}
        </section>
        <div className="max-lg:order-last empty:hidden">{about}</div>
      </div>
      {rail && <aside className="grid min-w-0 content-start gap-6" aria-label="Quick scan">
        {!!clips.length && <section aria-labelledby="jump" className="overflow-hidden rounded-xl border border-white/10 bg-panel">
          <h2 id="jump" className="h2 flex items-center justify-between px-5 pt-4 pb-3">Jump to Play<span className="num text-sm text-dim">{clips.length} {clips.length === 1 ? "play" : "plays"}</span></h2>
          <ul className="grid max-h-[22rem] gap-1 overflow-y-auto px-2 pb-2">{clips.map((c) => { const t = playType(c.type); return <li key={c.idx}><button type="button" onClick={() => jump(c)} aria-current={cur?.idx === c.idx || undefined}
            className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left transition-colors hover:bg-white/7 aria-[current]:bg-accent aria-[current]:text-[#0a0a0a]">
            <Play /><span className="shrink-0 font-semibold">{t.label}</span>{games && <span className="min-w-0 truncate text-sm opacity-75">{c.title}</span>}<span className="num ml-auto text-sm">{clock(c.at)}</span></button></li>; })}</ul>
        </section>}
        {aside}
      </aside>}
    </div>
  );
}
