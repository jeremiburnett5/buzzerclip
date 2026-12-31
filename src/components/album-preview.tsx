"use client";
import { useState } from "react";
import type { AlbumClip } from "@/lib/albums";
import { AUTO, topPlayers } from "@/lib/scouting";
import { scoutLabel, SHOTS } from "@/lib/sports";
import { clock } from "@/lib/types";
import { about, count, Player } from "./album-player";
import { Photo } from "./photo";

/** The scouting albums as a coach sees them, filled with a made-up opponent. Nothing here can be edited. */
export function AlbumPreview({ clips, film }: { clips: AlbumClip[]; film: boolean }) {
  const [tab, setTab] = useState<string>("scoring"), [current, setCurrent] = useState<string | null>(null);
  const top = topPlayers(clips), inside = (label: string | null) => clips.filter((c) => (c.labels as string[]).includes(label ?? ""));
  const tabs = AUTO.map((a) => ({ ...a, n: a.label ? inside(a.label).length : top.players.length })).filter((a) => a.n);
  const shown = inside(tabs.find((t) => t.id === tab)?.label ?? null);
  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-ink p-4 shadow-2xl shadow-black sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"><p className="text-xl font-bold tracking-[-0.02em] sm:text-2xl">Central High</p><p className="text-sm text-dim">Made-up opponent. Sample film from Pexels.</p></div>
      <div role="group" aria-label="Albums" className="strip mt-4">{tabs.map((t) => <button key={t.id} type="button" className="chip h-11" aria-pressed={tab === t.id} onClick={() => { setTab(t.id); setCurrent(null); }}>{t.name}<span className="tabular-nums opacity-70">{t.n}</span></button>)}</div>
      {tab === "top" ? <ol className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{top.players.slice(0, 6).map((p) => <li key={p.jersey} className="panel flex items-center gap-4 p-4">
        <span className="num grid size-14 shrink-0 place-items-center rounded-lg bg-white/7 text-2xl">{p.jersey}</span>
        <span className="min-w-0 flex-1"><span className="block font-semibold">Number {p.jersey}</span><span className="block text-sm text-dim">{SHOTS.filter(([id]) => p.shots[id]).map(([id, text]) => `${p.shots[id]} ${text.toLowerCase()}`).join(" · ") || count(p.clips, "clip")}</span></span>
        <span className="shrink-0 text-right"><span className="num block text-2xl leading-none">{p.points}</span><span className="text-xs text-dim">est. points</span></span></li>)}</ol>
        : <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          {film ? <Player clips={shown} current={current} onCurrent={setCurrent} poster={`/media/game/${clips[0]?.game_id}?poster`} /> : <Photo name="film-room" alt="A player finishing at the rim in an indoor gym" at="50% 30%" className="aspect-video" />}
          <ul aria-label="Clips" className="panel max-h-72 divide-y divide-line overflow-y-auto lg:max-h-[26rem]">{shown.map((c) => { const row = <>
            <span className="h-8 w-1 shrink-0 rounded-sm" style={{ background: scoutLabel(c.labels[0]).color }} /><span className="num w-7 shrink-0 text-right">{c.jersey || "–"}</span>
            <span className="min-w-0 flex-1 text-sm leading-tight font-semibold">{about(c)}</span><span className="stat text-sm text-dim">{clock(c.t)}</span></>, look = "flex min-h-14 w-full items-center gap-2.5 px-3 text-left";
            return <li key={c.id} className={current === c.id ? "bg-raise" : ""}>{film ? <button type="button" className={`${look} cursor-pointer hover:bg-raise`} onClick={() => setCurrent(c.id)}>{row}</button> : <div className={look}>{row}</div>}</li>; })}</ul>
        </div>}
    </div>
  );
}
