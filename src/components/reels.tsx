"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { clock, type Player, type Reel, type ReelKind } from "@/lib/types";
import { BackgroundNote, useAccount } from "./account-ui";
import { DeleteButton } from "./forms";
import { ReelBuilder } from "./reel-builder";

export const PAGE_CLOSED = "Your recruiting page opens for coaches once you have a plan. Until then, only you can see it.";
const NAME = { coach: "Coach reel", social: "Social reel" };

/** A player's reels, their recruiting page link, and the way into the Reel Builder. */
export function Studio({ player, plays, initial, sample }: { player: Player; plays: number; initial: Reel[]; sample: boolean }) {
  const playerId = player.id, share = `/p/${player.slug}`;
  const [reels, setReels] = useState(initial);
  const [building, setBuilding] = useState<ReelKind | null>(null);
  const [copied, setCopied] = useState(""), { live, upgrade } = useAccount();
  const load = useCallback(async () => {
    try { setReels((await api<{ reels: Reel[] }>(`/api/players/${playerId}/reels`)).reels); } catch { /* next tick retries */ }
  }, [playerId]);
  const working = reels.some((r) => r.status === "queued" || r.status === "rendering");
  useEffect(() => { if (!working) return; const t = setInterval(load, 1200); return () => clearInterval(t); }, [working, load]);

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <section className="min-w-0">
        <h2 className="h2 mb-4">Reels</h2>
        {!reels.length && <p className="text-dim">{plays ? "No reels yet. Make one and it shows up here." : `Tag some plays for ${player.name} in a game first.`}</p>}
        {working && <BackgroundNote className="mb-4" />}
        <ul className="grid gap-5 sm:grid-cols-2">
          {reels.map((r) => (
            <li key={r.id} className="panel overflow-hidden">
              <div className="grid h-72 place-items-center bg-black">
                {r.status === "ready" ? <video controls playsInline preload="none" poster={`/media/reel/${r.id}?poster`} src={`/media/reel/${r.id}`} className="h-72 w-full object-contain" />
                  : r.status === "failed" ? <p className="p-4 text-sm break-words text-bad">{r.error}</p>
                    : <div className="w-2/3 text-center" role="status"><p className="stat text-3xl">{Math.round(r.progress * 100)}%</p><p className="text-sm text-dim">{r.status === "queued" ? "Waiting its turn" : "Cutting clips"}</p></div>}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 p-4">
                <div><p className="font-semibold">{NAME[r.kind]}</p><p className="text-sm text-dim">{r.kind === "coach" ? "16:9" : "9:16"}, {r.clip_count} {r.clip_count === 1 ? "clip" : "clips"}{r.duration ? `, ${clock(r.duration)}` : ""}</p></div>
                <div className="flex gap-2">{r.status === "ready" && <a className="btn btn-sm" href={`/media/reel/${r.id}?download`}>Download</a>}
                  {!sample && (r.status === "ready" || r.status === "failed") && <span onClick={() => setTimeout(load, 400)}><DeleteButton url={`/api/reels/${r.id}`} what="reel" /></span>}</div>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <aside className="grid gap-6">
        {!sample && <section className="panel grid gap-3 p-5">
          <h2 className="h2">Make a reel</h2>
          <p className="text-sm text-dim">{plays} {plays === 1 ? "play" : "plays"} tagged. You choose the plays, trims, framing and music next.</p>
          <button type="button" className="btn btn-go" disabled={!plays} onClick={() => setBuilding("coach")}>Make 16:9 Coach Reel</button>
          <button type="button" className="btn btn-go" disabled={!plays} onClick={() => setBuilding("social")}>Make 9:16 Social Reel</button>
        </section>}
        <section className="panel p-5">
          <h2 className="h2 mb-3">Recruiting page</h2>
          <p className="mb-4 text-sm text-dim">Shows the newest coach reel, bio and play counts to anyone with the link.</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn" onClick={async () => {
              if (!live && !sample) return upgrade(PAGE_CLOSED);
              const url = `${location.origin}${share}`;
              try { await navigator.clipboard.writeText(url); setCopied("Link copied."); } catch { setCopied(url); }
            }}>Copy link</button>
            <Link className="btn" href={`${share}?owner=1`} target="_blank">Preview</Link></div>
          <p className="mt-2 text-sm break-all text-dim" role="status">{copied}</p>
        </section>
      </aside>
      {building && <ReelBuilder key={building} player={player} kind={building} onClose={() => setBuilding(null)} onMade={load} />}
    </div>
  );
}
