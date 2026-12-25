"use client";
import { useEffect, useRef } from "react";

/** Logs the open once per tab, then real seconds played (skipping ahead doesn't count). */
export function PublicReel({ playerId, reelId, preview, campaign }: { playerId: string; reelId: string | null; preview: boolean; campaign?: string }) {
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
  if (!reelId) return <div className="grid aspect-video place-items-center bg-panel text-dim">Highlight reel coming soon</div>;
  return (
    <video controls playsInline preload="metadata" poster={`/media/reel/${reelId}?poster`} src={`/media/reel/${reelId}`} className="aspect-video w-full bg-black"
      onTimeUpdate={(e) => {
        const s = seen.current, t = e.currentTarget.currentTime, d = t - s.last;
        if (d > 0 && d < 1.5) s.total += d;
        s.last = t;
        if ((s.total >= 3 && !s.sent) || s.total - s.sent >= 5) send();
      }} onPause={send} onEnded={send} />
  );
}
