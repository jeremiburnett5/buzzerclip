"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AlbumClip, ScoutBook } from "@/lib/albums";
import { api } from "@/lib/client";
import { AUTO, topPlayers } from "@/lib/scouting";
import { RESULTS, SCOUT_LABELS, scoutLabel, SHOTS, TURNOVERS, type ScoutLabel } from "@/lib/sports";
import { clock, NO_BOARD } from "@/lib/types";
import { DeleteButton, Err, useSubmit } from "./forms";
import { Dots, Full, Pause, Play, Sound, Star, Up } from "./icons";

const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const nameOf = (list: readonly (readonly [string, string])[], id: string) => list.find(([x]) => x === id)?.[1] ?? "";
const CONTROL = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-md hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35";

/** What happened, in a few words, such as "At the rim, fast break". */
const about = (c: AlbumClip) => [
  ...(c.labels.includes("scoring") ? [c.shot && c.shot !== "unknown" ? nameOf(SHOTS, c.shot) : "Basket"] : []),
  ...(c.labels.includes("turnover") ? [c.turnover && c.turnover !== "unknown" ? `Turnover: ${c.turnover}` : "Turnover"] : []),
  ...(c.labels.includes("fastbreak") ? [c.result && c.result !== "unknown" ? `Fast break: ${c.result}` : "Fast break"] : []),
  ...(c.labels.includes("allowed") ? [c.shot && c.shot !== "unknown" ? `Allowed: ${nameOf(SHOTS, c.shot).toLowerCase()}` : "Points allowed"] : []),
  ...(c.labels.includes("freethrow") ? ["Free throw"] : [])].join(" · ") || "Tagged play";

/** Plays a list of clips one after another, straight from each game's film. */
function Player({ clips, current, onCurrent }: { clips: AlbumClip[]; current: string | null; onCurrent: (id: string | null) => void }) {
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
        <video ref={video} playsInline preload="auto" muted={muted} className="absolute inset-0 size-full cursor-pointer object-contain" aria-label={c ? about(c) : "Album"} onClick={toggle}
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

type Place = { url: string; name: string; opponent: string };

/** Corrections to one clip. Everything saves as it's changed. */
function Edit({ c, albums, elsewhere, inAlbum, onPatch, onAdd, onRemove, onTakeOut }: { c: AlbumClip; albums: ScoutBook["albums"]; elsewhere: Place[]; inAlbum: string | null; onPatch: (b: object) => void; onAdd: (url: string) => void; onRemove: () => void; onTakeOut: () => void }) {
  const flip = (l: ScoutLabel) => onPatch({ labels: c.labels.includes(l) ? c.labels.filter((x) => x !== l) : [...c.labels, l] });
  const pick = (label: string, key: "shot" | "turnover" | "result", list: readonly (readonly [string, string])[]) => <label className="min-w-0"><span className="label">{label}</span>
    <select className="field text-sm" value={c[key] || "unknown"} onChange={(e) => onPatch({ [key]: e.target.value })}>{list.map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select></label>;
  return (
    <div className="grid gap-3 border-t border-line p-3">
      {!!c.unsure && <div className="flex flex-wrap items-center gap-3 text-sm"><p className="min-w-0 flex-1">We weren&apos;t sure about this one.</p><button type="button" className="btn btn-sm" onClick={() => onPatch({ unsure: 0 })}>Looks right</button></div>}
      {c.note && <p className="text-sm break-words text-dim">{c.note}</p>}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Labels">{SCOUT_LABELS.map((l) => <button key={l.id} type="button" className="chip" aria-pressed={c.labels.includes(l.id)} onClick={() => flip(l.id)}>{l.label}</button>)}</div>
      <div className="grid grid-cols-2 gap-3">
        <label><span className="label">Jersey number</span><input key={c.jersey} className="field text-sm" inputMode="numeric" maxLength={3} defaultValue={c.jersey} placeholder="Not known" onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} onBlur={(e) => { if (e.target.value.trim() !== c.jersey) onPatch({ jersey: e.target.value }); }} /></label>
        {(c.labels.includes("scoring") || c.labels.includes("allowed")) && pick("Shot", "shot", SHOTS)}
        {c.labels.includes("turnover") && pick("Turnover type", "turnover", TURNOVERS)}
        {c.labels.includes("fastbreak") && pick("Fast break result", "result", RESULTS)}</div>
      {(["start", "end"] as const).map((edge) => <div key={edge} className="flex items-center gap-2"><span className="w-28 text-sm text-dim capitalize">{edge} <span className="text-chalk tabular-nums">{clock(c[edge])}</span></span>
        {[-1, 1].map((by) => <button key={by} type="button" className="btn btn-sm" aria-label={`Move ${edge} one second ${by < 0 ? "earlier" : "later"}`} onClick={() => onPatch({ [edge]: c[edge] + by })}>{by < 0 ? "−1s" : "+1s"}</button>)}</div>)}
      <textarea aria-label="Private note" className="field h-20 py-2 text-sm" placeholder="Private note" maxLength={500} defaultValue={c.private_note} onBlur={(e) => { if (e.target.value !== c.private_note) onPatch({ private_note: e.target.value }); }} />
      {!!(albums.length || elsewhere.length) && <select aria-label="Add to an album" className="field text-sm" value="" onChange={(e) => e.target.value && onAdd(e.target.value)}>
        <option value="">Add to an album</option>{albums.filter((a) => !a.clips.includes(c.id)).map((a) => <option key={a.id} value={`/api/albums/${a.id}/clips`}>{a.name}</option>)}{elsewhere.map((a) => <option key={a.url} value={a.url}>{a.opponent}: {a.name}</option>)}</select>}
      <div className="flex flex-wrap gap-2">
        {inAlbum && <button type="button" className="btn btn-sm" onClick={onTakeOut}>Take out of {inAlbum}</button>}
        <button type="button" className="btn btn-sm" onClick={onRemove}>Remove clip</button>
        <Link className="btn btn-sm" href={`/games/${c.game_id}`}>Open the game</Link></div>
    </div>
  );
}

export function Scouting({ opponent, initial, upload, elsewhere }: { opponent: { id: string; name: string; color: string }; initial: ScoutBook; upload: React.ReactNode; elsewhere: Place[] }) {
  const router = useRouter(), url = `/api/opponents/${opponent.id}`;
  const [book, setBook] = useState(initial), [tab, setTab] = useState("top"), [game, setGame] = useState(""), [shot, setShot] = useState("");
  const [current, setCurrent] = useState<string | null>(null), [open, setOpen] = useState<string | null>(null), [naming, setNaming] = useState<"new" | "album" | "opponent" | null>(null);
  const { busy, error, go } = useSubmit();
  const refresh = useCallback(async () => setBook(await api<ScoutBook>(url)), [url]);
  const working = book.games.some((g) => g.status === "processing" || g.ai_status === "running"), waiting = working || book.exports.some((x) => x.status === "queued" || x.status === "rendering");
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => refresh().catch(() => { /* next tick retries */ }), 2500);
    return () => clearInterval(t);
  }, [waiting, refresh]);

  const games = [...new Map([...book.games.filter((g) => g.status === "ready").map((g) => [g.id, g.title] as const), ...book.clips.map((c) => [c.game_id, c.title] as const)])];
  const inGame = book.clips.filter((c) => !game || c.game_id === game), own = inGame.filter((c) => c.opponent_id === opponent.id);
  const top = topPlayers(own), jersey = tab.startsWith("#") ? tab.slice(1) : null, custom = book.albums.find((a) => a.id === tab), auto = AUTO.find((a) => a.id === tab);
  const album = jersey !== null ? own.filter((c) => c.jersey === jersey) : custom ? custom.clips.flatMap((id) => inGame.find((c) => c.id === id) ?? []) : auto?.label ? own.filter((c) => c.labels.includes(auto.label)) : [];
  const shots = tab === "scoring", shown = shots && shot ? album.filter((c) => (c.shot || "unknown") === shot) : album;
  const player = (n: string) => `#${n}${book.names[n] ? ` ${book.names[n]}` : ""}`;
  const title = jersey !== null ? player(jersey) : custom?.name ?? auto?.name ?? "";
  const move = (to: string) => { setTab(to); setShot(""); setCurrent(null); setOpen(null); setNaming(null); };
  const filter = (set: () => void) => { set(); setCurrent(null); setOpen(null); };

  const patch = (id: string, b: object) => go(async () => {
    const { clip } = await api<{ clip: AlbumClip }>(`/api/scout/${id}`, "PATCH", b);
    setBook((x) => ({ ...x, clips: x.clips.map((c) => (c.id === id ? clip : c)) }));
  });
  /** Leaves the player on the next clip when the one playing goes away. */
  const leave = (id: string) => { if (current === id) setCurrent(shown[shown.findIndex((c) => c.id === id) + 1]?.id ?? null); setOpen(null); };
  const remove = (id: string) => go(async () => { await api(`/api/scout/${id}`, "DELETE"); leave(id); setBook((x) => ({ ...x, clips: x.clips.filter((c) => c.id !== id), albums: x.albums.map((a) => ({ ...a, clips: a.clips.filter((c) => c !== id) })) })); });
  const setAlbum = (id: string, clips: string[]) => setBook((x) => ({ ...x, albums: x.albums.map((a) => (a.id === id ? { ...a, clips } : a)) }));
  const shift = (i: number, by: number) => { if (!custom) return; const ids = [...custom.clips]; [ids[i], ids[i + by]] = [ids[i + by], ids[i]]; go(async () => { await api(`/api/albums/${custom.id}`, "PATCH", { clips: ids }); setAlbum(custom.id, ids); }); };
  const save = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const name = String(new FormData(e.currentTarget).get("name") ?? "").trim();
    go(async () => {
      if (naming === "new") { const { id } = await api<{ id: string }>(`${url}/albums`, "POST", { name }); await refresh(); move(id); }
      else if (naming === "album") { await api(`/api/albums/${custom!.id}`, "PATCH", { name }); await refresh(); }
      else { await api(url, "PATCH", { name }); router.refresh(); }
      setNaming(null);
    });
  };
  const nameForm = (label: string, value: string) => <form className="flex min-w-0 flex-1 gap-2" onSubmit={save}><input name="name" aria-label={label} className="field h-9 max-w-xs min-w-0 text-sm" autoFocus required maxLength={60} defaultValue={value} placeholder={label} />
    <button className="btn btn-sm btn-go" disabled={busy}>Save</button><button type="button" className="btn btn-sm" onClick={() => setNaming(null)}>Cancel</button></form>;
  const tabs = [...AUTO.filter((a) => a.id !== "freethrow" || own.some((c) => c.labels.includes("freethrow"))).map((a) => ({ id: a.id as string, name: a.name as string, n: a.label ? own.filter((c) => c.labels.includes(a.label)).length : top.players.length })),
    ...book.albums.map((a) => ({ id: a.id, name: a.name, n: a.clips.filter((id) => inGame.some((c) => c.id === id)).length }))];

  return (
    <div data-studio>
      <header className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-60"><Link href="/scouting" className="text-sm text-dim hover:text-chalk hover:underline">Scouting</Link>
          {naming === "opponent" ? nameForm("Opponent's name", opponent.name) : <h1 className="truncate text-xl leading-tight font-bold tracking-[-0.02em] sm:text-2xl">{opponent.name}</h1>}</div>
        {games.length > 1 && <select aria-label="Game" className="field h-11 w-auto max-w-full text-sm" value={game} onChange={(e) => filter(() => setGame(e.target.value))}><option value="">All {games.length} games</option>{games.map(([id, t]) => <option key={id} value={id}>{t}</option>)}</select>}
        {upload}
        <details className="relative"><summary className="btn list-none px-3" aria-label="More options"><Dots /></summary><div className="panel absolute right-0 z-10 mt-1 grid gap-2 bg-raise p-2">
          <button type="button" className="btn" onClick={(e) => { e.currentTarget.closest("details")!.open = false; setNaming("opponent"); }}>Rename</button><DeleteButton url={url} what="opponent, their albums and exported videos" to="/scouting" /></div></details>
      </header>
      {book.games.filter((g) => g.status !== "ready" || g.ai_status === "running" || g.ai_status === "failed" || g.ai_message === NO_BOARD || /Stopped early|couldn't/.test(g.ai_message)).map((g) => <p key={g.id} className="panel mb-3 px-4 py-3 text-sm" role="status">
        <Link href={`/games/${g.id}`} className="font-semibold underline">{g.title}</Link> <span className="text-dim">{g.status === "processing" ? `Getting the video ready.${g.ai_status === "running" || g.ai_status === "done" ? ` ${g.ai_message}` : ""}` : g.status === "waiting" ? "Waiting for the video." : g.status !== "ready" ? "This video needs attention." : g.ai_message}{(g.status === "processing" || g.ai_status === "running") && " You can close this page. This keeps going."}</span></p>)}

      <div className="mb-4 flex items-start gap-2"><nav aria-label="Albums" className="strip min-w-0 flex-1">{tabs.map((t) => <button key={t.id} type="button" className="chip h-10" aria-pressed={tab === t.id || (t.id === "top" && jersey !== null)} onClick={() => move(t.id)}>{t.name}<span className="tabular-nums opacity-70">{t.n}</span></button>)}
        <button type="button" className="chip h-10 bg-transparent" onClick={() => setNaming("new")}>+ New album</button></nav></div>
      {naming === "new" && <div className="mb-4 flex">{nameForm("Album name", "")}</div>}
      <Err>{error}</Err>

      {tab === "top" ? <section aria-label="Top players" className="grid gap-3">
        <p className="max-w-prose text-sm text-dim">Points are estimates from the clips found, not official stats. Free throws aren&apos;t counted.{!!top.unknown && ` ${count(top.unknown, "basket")} ${top.unknown === 1 ? "has" : "have"} no jersey number yet.`}</p>
        {top.players.length ? <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{top.players.map((p) => <li key={p.jersey}><button type="button" onClick={() => move(`#${p.jersey}`)} className="panel flex h-full w-full cursor-pointer items-center gap-4 p-4 text-left transition-colors hover:bg-raise">
          <span className="num grid size-14 shrink-0 place-items-center rounded-lg bg-white/7 text-2xl">{p.jersey}</span>
          <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{book.names[p.jersey] || `Number ${p.jersey}`}</span><span className="block text-sm text-dim tabular-nums">{SHOTS.filter(([id]) => p.shots[id]).map(([id, text]) => `${p.shots[id]} ${id === "unknown" ? "other" : text.toLowerCase()}`).join(" · ") || "No baskets found"}</span><span className="block text-sm text-dim">{count(p.clips, "clip")}</span></span>
          <span className="shrink-0 text-right"><span className="num block text-2xl leading-none">{p.points}</span><span className="text-xs text-dim">est. points</span></span></button></li>)}</ol>
          : <p className="panel p-5 text-dim">{working ? "Players show up here once their clips are found." : "No players yet. Add a jersey number to a clip and that player shows up here."}</p>}
        {!!top.unknown && <button type="button" className="btn btn-sm justify-self-start" onClick={() => move("#")}>See clips with no jersey</button>}
      </section>
      : <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="grid min-w-0 gap-4"><Player clips={shown} current={current} onCurrent={setCurrent} />
          <div className="flex flex-wrap items-center gap-3">
            {naming === "album" && custom ? nameForm("Album name", custom.name) : <h2 className="h2 min-w-0 flex-1 basis-40 break-words">{jersey === "" ? "No jersey number" : title}</h2>}
            {!!jersey && <form key={jersey} onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }}><input aria-label="Player's name" className="field h-9 w-48 text-sm" placeholder="Name (optional)" maxLength={60} defaultValue={book.names[jersey] ?? ""}
              onBlur={(e) => { const name = e.target.value.trim(); if (name !== (book.names[jersey] ?? "")) go(async () => { await api(url, "PATCH", { jersey, name }); setBook((x) => ({ ...x, names: { ...x.names, [jersey]: name } })); }); }} /></form>}
            {custom && naming !== "album" && <><button type="button" className="btn btn-sm" onClick={() => setNaming("album")}>Rename</button>
              <button type="button" className="btn btn-sm" disabled={busy} onClick={() => { if (confirm(`Delete the album "${custom.name}"? Its clips stay in your other albums.`)) go(async () => { await api(`/api/albums/${custom.id}`, "DELETE"); move("top"); await refresh(); }); }}>Delete album</button></>}
            <button type="button" className="btn btn-sm btn-go" disabled={busy || !shown.length} onClick={() => go(async () => {
              await api(`${url}/exports`, "POST", { title: [opponent.name, jersey === "" ? "No jersey number" : title, shot && shots && nameOf(SHOTS, shot), game && games.find(([id]) => id === game)?.[1]].filter(Boolean).join(" - "), clips: shown.map((c) => c.id) }); await refresh(); })}>Export 16:9 Video</button>
          </div>
          <Exports list={book.exports} onDelete={(id) => go(async () => { await api(`/api/exports/${id}`, "DELETE"); await refresh(); })} /></div>

        <aside aria-label="Clips" className="panel min-w-0 lg:sticky lg:top-4 lg:flex lg:max-h-[calc(100dvh-9rem)] lg:flex-col">
          {shots && <div className="border-b border-line p-3"><select aria-label="Shot type" className="field text-sm" value={shot} onChange={(e) => filter(() => setShot(e.target.value))}>
            <option value="">All shots ({album.length})</option>{SHOTS.map(([id, text]) => <option key={id} value={id}>{text} ({album.filter((c) => (c.shot || "unknown") === id).length})</option>)}</select></div>}
          <ul className="divide-y divide-line lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            {!shown.length && <li className="p-5 text-dim">{custom ? "Open any clip and choose “Add to an album”, or add a tagged play from the Film Room." : working ? "Still looking. Clips show up here when they're found." : "Nothing here yet."}</li>}
            {shown.map((c, i) => <li key={c.id} className={current === c.id ? "bg-raise" : ""}>
              <div className="flex items-center"><button type="button" className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-2.5 py-1.5 pl-3 text-left hover:bg-raise" onClick={() => setCurrent(c.id)}>
                <span className="h-8 w-1 shrink-0 rounded-sm" style={{ background: scoutLabel(c.labels[0] ?? "freethrow").color }} /><span className="num w-7 shrink-0 text-right">{c.jersey || "–"}</span>
                <span className="min-w-0 flex-1"><span className="block text-sm leading-tight font-semibold">{about(c)}</span><span className="block truncate text-xs text-dim">{!!c.unsure && <span className="mr-1.5 font-semibold text-accent-hi">Check this</span>}{c.private_note || (games.length > 1 ? c.title : c.note)}</span></span>
                <span className="stat text-sm text-dim">{clock(c.t)}</span></button>
                {custom && !game && custom.clips.length === shown.length && [-1, 1].map((by) => <button key={by} type="button" className={`grid h-11 w-8 cursor-pointer place-items-center text-dim hover:text-chalk disabled:opacity-30 ${by > 0 ? "[&_svg]:rotate-180" : ""}`} aria-label={`Move clip ${by < 0 ? "up" : "down"}`} disabled={busy || !shown[i + by]} onClick={() => shift(i, by)}><Up /></button>)}
                <button type="button" aria-label={c.starred ? "Remove star" : "Star this clip"} aria-pressed={!!c.starred} onClick={() => patch(c.id, { starred: !c.starred })} className={`grid h-11 w-9 cursor-pointer place-items-center ${c.starred ? "text-accent-hi" : "text-dim hover:text-chalk"}`}><Star on={!!c.starred} /></button>
                <button type="button" aria-label="Edit this clip" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)} className="grid h-11 w-9 cursor-pointer place-items-center text-dim hover:text-chalk"><Dots /></button></div>
              {open === c.id && <Edit c={c} albums={book.albums} elsewhere={elsewhere} inAlbum={custom?.name ?? null} onPatch={(b) => patch(c.id, b)} onRemove={() => remove(c.id)} onAdd={(to) => go(async () => { await api(to, "POST", { clip_id: c.id }); await refresh(); })}
                onTakeOut={() => custom && go(async () => { await api(`/api/albums/${custom.id}/clips`, "DELETE", { clip_id: c.id }); leave(c.id); setAlbum(custom.id, custom.clips.filter((x) => x !== c.id)); })} />}
            </li>)}
          </ul>
        </aside>
      </div>}
      {tab === "top" && <div className="mt-6"><Exports list={book.exports} onDelete={(id) => go(async () => { await api(`/api/exports/${id}`, "DELETE"); await refresh(); })} /></div>}
    </div>
  );
}

function Exports({ list, onDelete }: { list: ScoutBook["exports"]; onDelete: (id: string) => void }) {
  if (!list.length) return null;
  return (
    <section className="panel"><h2 className="h2 p-4">Exported videos</h2><ul className="divide-y divide-line border-t border-line">{list.map((x) => <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <span className="min-w-0 flex-1 basis-48"><span className="block text-sm font-semibold break-words">{x.title}</span><span className="block text-sm text-dim tabular-nums" role="status">{x.status === "ready" ? `${count(x.clip_count, "clip")} · ${clock(x.duration)}` : x.status === "failed" ? x.error : x.status === "queued" ? "Waiting to start" : `Making the video… ${Math.round(x.progress * 100)}%`}</span></span>
      {x.status === "ready" && <><a className="btn btn-sm" href={`/media/album/${x.id}`} target="_blank">Watch</a><a className="btn btn-sm" href={`/media/album/${x.id}?download`}>Download</a></>}
      {(x.status === "ready" || x.status === "failed") && <button type="button" className="btn btn-sm" onClick={() => { if (confirm("Delete this video? The clips stay.")) onDelete(x.id); }}>Delete</button>}</li>)}</ul></section>
  );
}
