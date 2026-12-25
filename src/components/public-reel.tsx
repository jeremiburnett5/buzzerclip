"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { clock, PLAY_TYPES, type ReelClip } from "@/lib/types";
import { Play } from "./icons";

/** The coach reel, with every play in it listed below so a coach can jump straight to one.
 * Logs the open once per tab, then real seconds played (skipping ahead doesn't count). */
export function PublicReel({ playerId, reelId, clips, preview, campaign }: { clips: ReelClip[]; playerId: string; reelId: string | null; preview: boolean; campaign?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [now, setNow] = useState(0);
  const groups = useMemo(() => PLAY_TYPES.map((t) => ({ ...t, clips: clips.filter((c) => c.type === t.id) })).filter((g) => g.clips.length), [clips]);
  // The opponent only helps once there is more than one game.
  const games = new Set(clips.map((c) => c.title)).size > 1;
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
  if (!reelId) return <div className="grid aspect-video place-items-center rounded-xl bg-panel text-xl text-dim">Highlight reel coming soon</div>;
  const cur = now > 0 ? clips.findLast((c) => now >= c.at) : undefined;
  const jump = (c: ReelClip) => {
    const v = video.current!;
    v.currentTime = c.at + 0.02;
    v.play().catch(() => {});
    v.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  return (
    <>
    <video ref={video} controls playsInline preload="metadata" poster={`/media/reel/${reelId}?poster`} src={`/media/reel/${reelId}`} className="aspect-video max-h-[calc(100dvh-2rem)] w-full scroll-my-4 rounded-xl bg-black shadow-2xl shadow-black"
      onTimeUpdate={(e) => {
        const s = seen.current, t = e.currentTarget.currentTime, d = t - s.last;
        if (d > 0 && d < 1.5) s.total += d;
        s.last = t; setNow(t);
        if ((s.total >= 3 && !s.sent) || s.total - s.sent >= 5) send();
      }} onPause={send} onEnded={send} />
      {!!groups.length && <div className="mt-14">
        <h2 className="display text-4xl sm:text-5xl">Jump to a play</h2>
        <div className="mt-8 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">{groups.map((g) => <section key={g.id} aria-label={g.label}>
          <h3 className="flex items-center gap-3 pb-3"><span className="h-6 w-1.5 rounded-sm" style={{ background: g.color }} /><span className="h2">{g.label}</span><span className="num text-2xl leading-none text-dim">{g.clips.length}</span></h3>
          <ul className="grid gap-1.5">{g.clips.map((c) => <li key={c.idx}><button onClick={() => jump(c)} aria-current={cur?.idx === c.idx || undefined}
            className="group flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-lg bg-white/5 px-4 text-left transition-colors hover:bg-white/10 aria-[current]:bg-accent">
            <Play /><span className="shrink-0 font-semibold">{g.label} <span aria-hidden className="mx-1 text-white/50">·</span> <span className="stat">{clock(c.at)}</span></span>{games && <span className="min-w-0 flex-1 truncate text-right text-sm text-white/75">{c.title}</span>}</button></li>)}</ul>
        </section>)}</div>
      </div>}
    </>
  );
}
