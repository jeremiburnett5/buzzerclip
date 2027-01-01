"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { UNSURE } from "@/lib/sports";
import { clock, PLAY_TYPES, playType, type Candidate, type Game, type Player, type PlayType, type ReelKind } from "@/lib/types";
import { Err, useSubmit } from "./forms";
import { ReelBuilder } from "./reel-builder";
import { SpotPicker, type Spot } from "./spot";

/** A clip that plays round and round while it's on screen. The film only loads once the card scrolls into view. */
export function Preview({ src, start, end }: { src: string; start: number; end: number }) {
  const video = useRef<HTMLVideoElement>(null), [seen, setSeen] = useState(false);
  useEffect(() => {
    const v = video.current!, o = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: "80px" });
    o.observe(v);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    const v = video.current!;
    if (!seen) return;
    v.src = src;
    // Letting go of the film off screen keeps phones from running out of video players.
    return () => { v.removeAttribute("src"); v.load(); };
  }, [seen, src]);
  return <video ref={video} muted playsInline preload="metadata" className="aspect-video w-full cursor-pointer rounded-md bg-black object-contain" aria-label={`Clip from ${clock(start)} to ${clock(end)}`}
    onLoadedMetadata={(e) => { const v = e.currentTarget; v.currentTime = start; if (!matchMedia("(prefers-reduced-motion: reduce)").matches) v.play().catch(() => {}); }}
    onTimeUpdate={(e) => { const v = e.currentTarget; if (v.currentTime >= end || v.currentTime < start - 1) v.currentTime = start; }}
    onEnded={(e) => { e.currentTarget.currentTime = start; e.currentTarget.play().catch(() => {}); }}
    onClick={(e) => { const v = e.currentTarget; if (v.paused) v.play().catch(() => {}); else v.pause(); }} />;
}

type Change = { review?: Candidate["review"]; player_id?: string; type?: PlayType; spot?: Spot | null };

function Card({ c, game, players, onChange }: { c: Candidate; game: Game; players: Player[]; onChange: (b: Change) => void }) {
  const k = playType(c.type), src = `/media/game/${game.id}`, start = Math.max(0, c.t - k.pre), end = Math.min(game.duration, c.t + k.post), [circle, setCircle] = useState(false);
  const who = players.find((p) => p.id === c.player_id), at = c.loc_t != null ? { t: c.loc_t, x: c.loc_x!, y: c.loc_y! } : null;
  return (
    <li data-play={c.id} tabIndex={-1} aria-label={`${k.label} at ${clock(c.t)}`} className={`panel grid content-start gap-3 p-3 transition-opacity ${c.review === "keep" ? "ring-2 ring-accent" : c.review === "drop" ? "opacity-55" : ""}`}>
      {circle ? <SpotPicker src={src} width={game.width} height={game.height} at={at} on={!!c.spot_by} around={c.t - 1.5} start={start} end={end - 0.5} onChange={(spot) => onChange({ spot })} /> : <Preview src={src} start={start} end={end} />}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="stat">{clock(c.t)}</span>
        <select aria-label="Play type" className="h-9 cursor-pointer rounded-md bg-white/7 px-2 text-sm font-semibold" value={c.type} onChange={(e) => onChange({ type: e.target.value as PlayType })}>{PLAY_TYPES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
        <span className="text-sm text-dim tabular-nums">{Math.round(c.confidence * 100)}% sure{c.confidence < UNSURE && <span className="text-chalk"> · Check this</span>}</span>
        <button type="button" aria-pressed={circle} className="ml-auto h-9 cursor-pointer text-sm font-semibold text-accent-hi hover:underline" onClick={() => setCircle(!circle)}>{circle ? "Show clip" : c.spot_by ? "Player circled" : "Circle player"}</button>
      </div>
      {c.note && <p className="text-sm break-words text-dim">{c.note}</p>}
      <div><p className="mb-1.5 text-sm">{who ? <span className="font-semibold">#{who.jersey} {who.name}</span> : <span className="text-dim">{c.jersey ? `Number ${c.jersey} isn't on your roster` : "No player picked"}</span>}</p>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Who made this play">{[null, ...players].map((p) => <button key={p?.id ?? "none"} type="button" role="radio" aria-checked={c.player_id === (p?.id ?? null)} aria-label={p ? `#${p.jersey} ${p.name}` : "No player"} onClick={() => onChange({ player_id: p?.id ?? "" })}
          className={`num h-10 min-w-11 cursor-pointer rounded-md px-2.5 transition-colors ${c.player_id === (p?.id ?? null) ? "bg-chalk text-ink" : "bg-white/7 hover:bg-white/14"}`}>{p?.jersey ?? "None"}</button>)}</div></div>
      <div className="grid grid-cols-2 gap-2">
        {(["drop", "keep"] as const).map((r) => <button key={r} type="button" aria-pressed={c.review === r} onClick={() => onChange({ review: c.review === r ? "" : r })}
          className={`btn h-13 ${r === "keep" ? "aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-[#0a0a0a]" : "aria-pressed:bg-white/14"}`}>{r === "keep" ? (c.review === r ? "Kept" : "Keep") : c.review === r ? "Dropped" : "Drop"}</button>)}
      </div>
    </li>
  );
}

export function Review({ game, initial, stopped, players }: { game: Game; initial: Candidate[]; stopped: string; players: Player[] }) {
  const [plays, setPlays] = useState(initial), { busy, error, go, setError } = useSubmit(), [building, setBuilding] = useState<{ player: Player; kind: ReelKind } | null>(null), [built, setBuilt] = useState<string | null>(null), [made, setMade] = useState<Player | null>(null);
  const change = async (id: string, b: Change) => {
    // Shown at once and put back if it doesn't save, so tapping through a long list never waits.
    const before = plays.find((p) => p.id === id)!, { spot, ...rest } = b;
    const put = (c: Candidate) => setPlays((x) => x.map((p) => (p.id === id ? c : p)));
    setError(""); setBuilt(null);
    put({ ...before, ...rest, ...(b.player_id !== undefined && { player_id: b.player_id || null }), ...(spot && { loc_t: spot.t, loc_x: spot.x, loc_y: spot.y, spot_by: "hand" as const }), ...(spot === null && { spot_by: "" as const }) });
    try { await api(`/api/candidates/${id}`, "PATCH", b); } catch (e) { put(before); setError((e as Error).message); }
  };
  const all = (list: Candidate[], review: Candidate["review"]) => go(async () => {
    const ids = list.map((c) => c.id);
    await api(`/api/games/${game.id}/review`, "PATCH", { ids, review });
    setBuilt(null); setPlays((x) => x.map((c) => (ids.includes(c.id) ? { ...c, review } : c)));
  });

  // K keeps and D drops the card nearest the middle of the screen, then moves on to the next one.
  const latest = useRef(change);
  useEffect(() => { latest.current = change; });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const review = { k: "keep", d: "drop" }[e.key.toLowerCase()] as "keep" | "drop" | undefined;
      if (!review || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest("input,select,textarea") || document.querySelector("dialog[open]")) return;
      const cards = [...document.querySelectorAll<HTMLElement>("[data-play]")].filter((el) => el.offsetParent), held = (e.target as HTMLElement).closest<HTMLElement>("[data-play]");
      const mid = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - innerHeight / 2) + Math.abs(r.left) / 1000; };
      const card = held ?? cards.sort((a, b) => mid(a) - mid(b))[0];
      if (!card) return;
      void latest.current(card.dataset.play!, { review });
      const order = [...document.querySelectorAll<HTMLElement>("[data-play]")].filter((el) => el.offsetParent), next = order[order.indexOf(card) + 1];
      next?.focus({ preventScroll: true }); next?.scrollIntoView({ block: "center" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const one = game.clip_mode === "player", sure = (c: Candidate) => c.status === "checked";
  const groups = [
    { title: one ? `Plays by #${game.target_jersey}` : "Plays we found", list: plays.filter((c) => sure(c) && c.mine === "yes"), open: true, note: "" },
    { title: one ? "Might be you" : "Might be your team", list: plays.filter((c) => sure(c) && c.mine === "unsure"), open: true, note: one ? "We couldn't read the jersey number on these." : "We couldn't tell which team made these." },
    { title: "Other players", list: plays.filter((c) => sure(c) && c.mine === "no"), open: false, note: "Someone else made these. Pick their jersey to keep one." },
    { title: "More possible plays", list: plays.filter((c) => !sure(c)), open: false, note: "These weren't double-checked, so more of them will be wrong." },
  ].filter((g) => g.list.length);
  const kept = plays.filter((c) => c.review === "keep"), cast = players.filter((p) => kept.some((c) => c.player_id === p.id)).sort((a, b) => kept.filter((c) => c.player_id === b.id).length - kept.filter((c) => c.player_id === a.id).length);
  const make = () => go(async () => {
    const { added } = await api<{ added: number }>(`/api/games/${game.id}/review`, "POST");
    setBuilt(added ? `${added} ${added === 1 ? "play" : "plays"} added to the Film Room.` : "Your plays are up to date.");
    const first = players.find((p) => one && p.jersey === game.target_jersey && cast.includes(p)) ?? cast[0];
    if (first) setBuilding({ player: first, kind: "coach" });
  });

  return (
    <div className="pb-28">
      <p className="mt-1 mb-6 max-w-prose text-dim">{plays.length ? "Keep the plays you want in a reel. Tap a jersey to change who made one." : "We didn't find any plays in this game. You can still tag them by hand in the Film Room."}{!!plays.length && <span className="hidden lg:inline"> Press K to keep and D to drop.</span>}</p>
      {stopped && <p className="panel mb-6 p-4 text-sm" role="note">{stopped}</p>}
      <div className="grid gap-8">{groups.map((g) => {
        const every = g.list.every((c) => c.review === "keep");
        const head = <span className="h2">{g.title} <span className="text-dim tabular-nums">{g.list.length}</span></span>;
        const pick = <button type="button" className="btn btn-sm" disabled={busy} onClick={() => all(g.list, every ? "" : "keep")}>{every ? "Clear all" : "Select all"}</button>;
        const body = <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{g.list.map((c) => <Card key={c.id} c={c} game={game} players={players} onChange={(b) => void change(c.id, b)} />)}</ul>;
        return g.open ? <section key={g.title}><div className="mb-3 flex items-end justify-between gap-3"><div><h2>{head}</h2>{g.note && <p className="mt-1 text-sm text-dim">{g.note}</p>}</div>{pick}</div>{body}</section>
          : <details key={g.title} className="group/d"><summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 border-t border-line pt-4">{head}<span className="text-sm font-semibold text-dim group-open/d:hidden">Show</span><span className="hidden text-sm font-semibold text-dim group-open/d:inline">Hide</span></summary><div className="mt-2 mb-3 flex items-center justify-between gap-3"><p className="text-sm text-dim">{g.note}</p>{pick}</div>{body}</details>;
      })}</div>
      {!!plays.length && <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-band pb-[env(safe-area-inset-bottom)]"><div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <p className="min-w-0 flex-1 text-sm" role="status"><span className="font-semibold tabular-nums">{kept.length} kept</span>{built && <span className="text-dim"> · {built}</span>}{made && <> · <Link href={`/studio/${made.id}`} className="underline">See {made.name}&apos;s reel</Link></>}</p>
        {built && !!cast.length && <select aria-label="Make another reel" className="field h-11 w-auto max-w-full text-sm" value="" onChange={(e) => { const [id, kind] = e.target.value.split("/"), p = players.find((x) => x.id === id); if (p) setBuilding({ player: p, kind: kind as ReelKind }); }}>
          <option value="">Make another reel</option>{cast.flatMap((p) => [<option key={`${p.id}c`} value={`${p.id}/coach`}>#{p.jersey} 16:9 coach reel</option>, <option key={`${p.id}s`} value={`${p.id}/social`}>#{p.jersey} 9:16 social reel</option>])}</select>}
        <button type="button" className="btn btn-go" disabled={busy || !kept.length} onClick={make}>Build Reel</button>
        <Err>{error}</Err></div></div>}
      {building && <ReelBuilder key={`${building.player.id}${building.kind}`} player={building.player} kind={building.kind} onClose={() => setBuilding(null)} onMade={() => setMade(building.player)} />}
    </div>
  );
}
