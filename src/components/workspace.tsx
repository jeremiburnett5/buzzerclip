"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client";
import { clock, NO_BOARD, PLAY_TYPES, playType, type Game, type Player, type PlayType, type ReelKind, type Tag } from "@/lib/types";
import { BackgroundNote, useAccount } from "./account-ui";
import { BoxScore } from "./box-score";
import { FindPlays, FindStatus, type Find } from "./find-plays";
import { Err, UploadAgain } from "./forms";
import { Dots, Full, Pause, Play, Sound, Star } from "./icons";
import { ReelBuilder } from "./reel-builder";
import { PAGE_CLOSED } from "./reels";
import { ShareLink } from "./share-link";
import { SpotPicker } from "./spot";

const RULER = [2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1200];
// The plays people tag most come first. Keys 1–9 stay the same.
const BUTTONS = (["three", "finish", "steal", "assist", "block", "rebound", "big", "defense", "turnover"] as const).map(playType);

/** A place a coach can put a play while scouting. */
export type AlbumChoice = { url: string; name: string; opponent: string };

/** `shared` is where the film plays from on a view-only link. With it, everything that changes the game is left out. */
export function Workspace({ shared, initial, initialTags, players, find, albums = null, player = null, heading, menu, sample }:
  { shared?: string; initial: Game; initialTags: Tag[]; players: Player[]; find: Find | null; albums?: AlbumChoice[] | null; player?: string | null; heading: React.ReactNode; menu: React.ReactNode; sample: boolean }) {
  const locked = !!shared || sample;
  const [game, setGame] = useState(initial);
  const [tags, setTags] = useState(initialTags);
  const [who, setWho] = useState(player);                     // player the next tag goes to
  const [fPlayer, setFPlayer] = useState(player ?? "");        // "" all, "none" untagged
  const [fType, setFType] = useState<PlayType | "">("");
  const [fStar, setFStar] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [sheet, setSheet] = useState(false);                   // phones: the export panel is open
  const list = useRef<HTMLElement>(null);
  const [box, setBox] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [paused, setPaused] = useState(true);
  const [muted, setMuted] = useState(false);
  const queue = useRef<Tag[]>([]);                             // clips still to play; first is current
  const [playing, setPlaying] = useState<string | null>(null);

  const busy = game.status === "processing" || game.status === "waiting" || game.ai_status === "running";
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(async () => {
      try {
        const r = await api<{ game: Game; tags: Tag[] }>(`/api/games/${initial.id}`);
        setGame(r.game); setTags(r.tags);
      } catch { /* next tick retries */ }
    }, 1500);
    return () => clearInterval(t);
  }, [busy, initial.id]);

  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const shown = tags.filter((t) => (!fType || t.type === fType) && (!fStar || t.starred) && (!fPlayer || (fPlayer === "none" ? !t.player_id : t.player_id === fPlayer)));

  const act = useCallback(async (work: () => Promise<void>) => {
    setError("");
    try { await work(); } catch (e) { setError((e as Error).message); }
  }, []);

  const add = useCallback((type: PlayType) => act(async () => {
    const t = video.current?.currentTime ?? 0;
    const { tag } = await api<{ tag: Tag }>(`/api/games/${initial.id}/tags`, "POST", { type, t, player_id: who });
    setTags((x) => [...x, tag].sort((a, b) => a.t - b.t));
    setFlash(`${playType(type).label}${who ? ` for #${byId.get(who)?.jersey}` : ""} tagged at ${clock(t)}`);
  }), [act, byId, initial.id, who]);

  const patch = (id: string, b: Partial<Tag> & { spot?: { t: number; x: number; y: number } | null }) => act(async () => {
    const { tag } = await api<{ tag: Tag }>(`/api/tags/${id}`, "PATCH", b);
    setTags((x) => x.map((t) => (t.id === id ? tag : t)));
  });

  const play = (list: Tag[]) => {
    const v = video.current;
    if (!v || !list.length) return;
    queue.current = list;
    setPlaying(list[0].id);
    v.currentTime = list[0].start;
    v.play().catch(() => {});
  };
  const onTime = () => {
    const v = video.current!;
    setNow(v.currentTime);
    const cur = queue.current[0];
    if (!cur) return;
    if (v.currentTime < cur.start - 1 || v.currentTime > cur.end + 1) { queue.current = []; setPlaying(null); return; }
    if (v.currentTime >= cur.end) {
      const rest = queue.current.slice(1);
      if (rest.length) play(rest); else { v.pause(); queue.current = []; setPlaying(null); }
    }
  };

  // Browsers can leave the first frame black until something seeks.
  const firstFrame = (v: HTMLVideoElement) => { if (v.currentTime === 0 && v.paused) v.currentTime = 0.1; };
  useEffect(() => { const v = video.current; if (v && v.readyState > 0) firstFrame(v); }, [game.status]);

  useEffect(() => {
    if (game.status !== "ready") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest("input,select,textarea") || document.querySelector("dialog[open]")) return;
      const v = video.current!;
      const k = PLAY_TYPES.find((p) => p.key === e.key);
      if (k) { if (locked) return; if (!e.repeat) add(k.id); }
      else if (e.key === "ArrowLeft") v.currentTime -= e.shiftKey ? 1 : 5;
      else if (e.key === "ArrowRight") v.currentTime += e.shiftKey ? 1 : 5;
      else if (e.key === " " && !(e.target as HTMLElement).closest("button,a,video,summary")) { if (v.paused) v.play(); else v.pause(); }
      else return;
      if ((e.target as HTMLElement) !== v || k) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [add, game.status, locked]);

  const share = () => setSharing(true);
  const score = () => { video.current?.pause(); setBox(true); };
  const shut = (e: React.MouseEvent) => { e.currentTarget.closest("details")!.open = false; };
  const bar = (children?: React.ReactNode) => (
    <header className="relative z-20 mb-3 flex items-center gap-x-4 gap-y-3 md:flex-wrap lg:mb-4">
      <div className="min-w-0 flex-1 md:min-w-48">{heading}</div>{children}
      <div className="ml-auto flex shrink-0 gap-2">
        {game.status === "ready" && <><button type="button" className={`btn btn-sm ${locked ? "" : "max-md:hidden"}`} onClick={score}>Box Score</button>{!locked && <button type="button" className="btn btn-sm max-md:hidden" onClick={share}>Share with Team</button>}</>}
        {!locked && <details className="relative shrink-0"><summary className="btn btn-sm list-none" aria-label="More game options"><Dots /></summary>
          <div className="panel absolute right-0 z-10 mt-1 grid gap-2 bg-raise p-2">
            {game.status === "ready" && <><button type="button" className="btn md:hidden" onClick={(e) => { shut(e); score(); }}>Box Score</button>{!sample && <button type="button" className="btn md:hidden" onClick={(e) => { shut(e); share(); }}>Share with Team</button>}</>}
            {menu}</div></details>}</div>
      {sharing && <ShareLink game={game.id} title={game.title} sample={sample} onClose={() => setSharing(false)} />}
      {box && <BoxScore title={game.title} tags={tags} players={players} onClose={() => setBox(false)} />}
    </header>
  );
  if (game.status !== "ready") return (<>{bar()}
    <div className="panel grid justify-items-start gap-4 p-8">
      {game.status === "failed" ? <><h2 className="h2">This video didn&apos;t load</h2><p className="max-w-prose break-words text-dim">{game.error}</p></>
        : game.status === "recording" ? <><h2 className="h2">Recording not finished</h2><p className="text-dim">Go back to the camera, or build the game from the video saved so far.</p></>
          : game.status === "waiting" ? <><h2 className="h2">Waiting for the video</h2><p className="max-w-prose text-dim">The upload hasn&apos;t finished. If it stopped, choose the file again. The same file carries on where it left off.</p></>
            : <><h2 className="h2">Getting the video ready</h2><p className="text-dim" role="status">{game.step || "Starting"}</p>
              {(game.ai_status === "running" || game.ai_status === "done") && <p className="text-dim" role="status">{game.ai_message}{game.ai_status === "done" && game.ai_message !== NO_BOARD && " You can watch them once the video is ready."}</p>}<BackgroundNote /></>}
      {game.source !== "live" && !sample && ["failed", "waiting"].includes(game.status) && <UploadAgain game={game.id} onSent={() => setGame({ ...game, status: "processing", step: "", error: null })} />}
      {game.source === "live" && ["failed", "recording"].includes(game.status) && <div className="flex flex-wrap gap-3">
        {game.status === "recording" && <Link className="btn" href={`/live/${game.id}`}>Open camera</Link>}
        <button className="btn btn-go" onClick={() => act(async () => { await api(`/api/games/${game.id}/finish`, "POST"); setGame({ ...game, status: "processing" }); })}>Build from saved video</button></div>}
      <Err>{error}</Err>
    </div></>
  );

  // Film close to 16:9 fills the frame. Taller film, such as upright phone video, is shown whole over a blurred copy of itself.
  const film = shared ?? `/media/game/${game.id}`, poster = `${film}?poster`;
  const viewOnly = locked;
  const shape = game.width / game.height, wide = shape > 1.6 && shape < 2;
  const cur = tags.find((t) => t.id === playing);
  const step = RULER.find((s) => game.duration / s <= 9) ?? 1800;
  const pct = (t: number) => `${Math.min(100, (t / game.duration) * 100)}%`;
  const seek = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * game.duration;
    video.current!.currentTime = t; setNow(t);
  };
  const toggle = () => { const v = video.current!; if (v.paused) v.play().catch(() => {}); else v.pause(); };
  const fullscreen = () => {
    if (document.fullscreenElement) return void document.exitFullscreen();
    // iPhones only let the video itself go full screen.
    if (document.fullscreenEnabled) stage.current!.requestFullscreen().catch(() => {});
    else (video.current as HTMLVideoElement & { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen?.();
  };

  return (
    <div data-studio>
    {bar(!viewOnly && <Export key={who ?? "team"} sample={sample} players={players} tags={tags} initial={who ?? ""} open={sheet} onBuild={() => video.current?.pause()} />)}
    {game.error && <p className="panel mb-4 p-4 text-dim" role="status">{game.error}</p>}
    {find && <FindStatus game={game} find={find} query={player ? `?player=${player}` : ""} />}
    {/* The clip list is 380 or 420px. In a short window it widens instead, so the film shrinks and the play buttons stay on screen. */}
    <div className="grid grid-cols-1 items-start gap-4 lg:gap-6 lg:grid-cols-[minmax(0,1fr)_max(380px,calc(100%-1.5rem-max(34rem,(100dvh-20rem)*16/9)))] xl:grid-cols-[minmax(0,1fr)_max(420px,calc(100%-1.5rem-max(34rem,(100dvh-20rem)*16/9)))]">
      <div className="grid min-w-0 grid-cols-1 gap-4">
        <section ref={stage} className="group/stage overflow-hidden bg-panel max-sm:-mx-4 sm:rounded-lg [&:fullscreen]:flex [&:fullscreen]:flex-col" aria-label="Film">
          <div className="relative aspect-video overflow-hidden bg-black group-[:fullscreen]/stage:aspect-auto group-[:fullscreen]/stage:min-h-0 group-[:fullscreen]/stage:flex-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {!wide && <img src={poster} alt="" className="absolute inset-0 size-full scale-125 object-cover opacity-45 blur-2xl" />}
          <video ref={video} src={film} poster={poster} playsInline preload="auto" onLoadedMetadata={(e) => firstFrame(e.currentTarget)} aria-label={game.title} onTimeUpdate={onTime} onClick={toggle}
            onPlay={() => setPaused(false)} onPause={() => setPaused(true)} onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
            className={`absolute inset-0 size-full cursor-pointer ${wide ? "object-cover" : "object-contain"} group-[:fullscreen]/stage:object-contain`} />
            {paused && now < 0.5 && <button type="button" onClick={toggle} aria-label="Play the film" className="group/play absolute inset-0 grid cursor-pointer place-items-center">
              <span className="grid size-16 place-items-center rounded-full bg-black/55 ring-1 ring-white/25 backdrop-blur-sm transition-[scale,background-color] duration-150 ease-out group-hover/play:scale-105 group-hover/play:bg-accent lg:size-20 [&_svg]:size-7 lg:[&_svg]:size-8"><Play /></span></button>}</div>

          {/* Phones: controls, tag buttons, then the timeline. Desktop: the timeline sits between the controls, right under the film. */}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[auto_minmax(0,1fr)_auto]">
          <div className="flex h-11 min-w-0 items-center gap-1 pl-1 max-lg:border-b max-lg:border-line sm:pl-2 lg:h-14">
            <button type="button" className={CONTROL} onClick={toggle} aria-label={paused ? "Play" : "Pause"}>{paused ? <Play /> : <Pause />}</button>
            <p className="stat shrink-0 px-2">{clock(now)} <span className="text-dim">/ {clock(game.duration)}</span></p>
            <p className="min-w-0 flex-1 truncate px-2 text-sm text-dim lg:hidden">{cur && <><span className="font-semibold text-chalk">{playType(cur.type).label}</span>{cur.player_id && `, #${byId.get(cur.player_id)?.jersey} ${byId.get(cur.player_id)?.name}`}</>}</p>
          </div>
          <div className="flex h-11 items-center pr-1 max-lg:border-b max-lg:border-line sm:pr-2 lg:order-2 lg:h-14">
            <button type="button" className={CONTROL} onClick={() => { video.current!.muted = !video.current!.muted; }} aria-label={muted ? "Turn sound on" : "Mute"}><Sound off={muted} /></button>
            <button type="button" className={CONTROL} onClick={fullscreen} aria-label="Full screen"><Full /></button>
          </div>

          {!viewOnly && <div className="col-span-full grid gap-2.5 p-3 lg:order-3 lg:border-t lg:border-line" aria-label="Tag a play">
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Player for the next tag">
              {[null, ...players].map((p) => <button key={p?.id ?? "team"} type="button" role="radio" aria-checked={who === (p?.id ?? null)} title={p?.name ?? "No player"} aria-label={p ? `#${p.jersey} ${p.name}` : "Team, no player"}
                onClick={() => setWho(p?.id ?? null)}
                className={`num h-10 min-w-11 cursor-pointer rounded-md px-2.5 lg:h-9 lg:max-xl:min-w-9 lg:max-xl:px-2 transition-colors ${who === (p?.id ?? null) ? "bg-chalk text-ink" : "bg-white/7 hover:bg-white/14"}`}>{p?.jersey ?? "Team"}</button>)}
            </div>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5 xl:grid-cols-9">
              {BUTTONS.map((p) => <button key={p.id} type="button" onClick={() => add(p.id)}
                className="flex h-12 min-w-0 cursor-pointer touch-manipulation items-center justify-center gap-1.5 rounded-md bg-white/7 px-1 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-white/14 active:bg-accent lg:flex-col lg:gap-0">
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: p.color }} />{p.label}</span><kbd className="hidden font-sans text-xs leading-4 font-medium text-dim lg:block">{p.key}</kbd></button>)}
            </div>
            <p className="min-h-5 truncate text-sm" role="status">{flash || <span className="text-dim"><span className="lg:hidden">Pick a jersey, then tap right after the play.</span>
              <span className="hidden text-xs lg:inline">{[["1–9", "tag a play"], ["Space", "play or pause"], ["← →", "skip 5 seconds"], ["Shift ← →", "skip 1 second"]].map(([k, v]) => <span key={k} className="mr-5"><kbd className="mr-1.5 font-sans font-semibold text-chalk">{k}</kbd>{v}</span>)}</span></span>}</p>
            <Err>{error}</Err>
          </div>}

          <div className="relative h-16 cursor-pointer touch-none bg-[#060608] select-none max-lg:col-span-full lg:order-1 lg:h-14" aria-label="Timeline" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); seek(e); }}
            onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e); }}>
            {Array.from({ length: Math.floor(game.duration / step) + 1 }, (_, i) => i * step).map((t, i) => <span key={t} className={`pointer-events-none absolute inset-y-0 border-l border-line pl-1.5 text-xs leading-6 text-dim tabular-nums ${i % 2 ? "max-sm:hidden" : ""}`} style={{ left: pct(t) }}>
              {t / game.duration < 0.95 && clock(t)}</span>)}
            {shown.map((t) => <button key={t.id} type="button" aria-label={`${playType(t.type).label} at ${clock(t.t)}`} title={`${playType(t.type).label} ${clock(t.t)}`}
              onPointerDown={(e) => e.stopPropagation()} onClick={() => play([t])}
              className={`absolute top-6 bottom-2 min-w-1.5 cursor-pointer rounded-sm border-l-3 hover:brightness-125 ${playing === t.id ? "outline outline-chalk" : ""}`}
              style={{ left: pct(t.start), width: pct(t.end - t.start), borderColor: playType(t.type).color, background: `${playType(t.type).color}40` }} />)}
            <div className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-chalk before:absolute before:top-0 before:left-1/2 before:size-2.5 before:-translate-x-1/2 before:rounded-full before:bg-chalk" style={{ left: pct(now) }} />
          </div>
          </div>
        </section>

        <Breakdown tags={tags} players={players} onPick={(p, t) => { setFPlayer(p); setFType(t); setFStar(false); if (innerWidth < 1024) list.current?.scrollIntoView(); }} />
      </div>

      <aside ref={list} aria-label="Plays" className="panel min-w-0 lg:sticky lg:top-4 lg:flex lg:max-h-[calc(100dvh-9rem)] lg:flex-col">
        <div className="grid gap-2 border-b border-line p-3">
          <div className="flex gap-2" role="group" aria-label="Filter plays">
            <select aria-label="Player" className="field min-w-0 flex-1 text-sm" value={fPlayer} onChange={(e) => setFPlayer(e.target.value)}>
              <option value="">All players</option>{players.map((p) => <option key={p.id} value={p.id}>#{p.jersey} {p.name}</option>)}{tags.some((t) => !t.player_id) && <option value="none">No player</option>}</select>
            <select aria-label="Play type" className="field min-w-0 flex-1 text-sm" value={fType} onChange={(e) => setFType(e.target.value as PlayType | "")}>
              <option value="">All plays</option>{BUTTONS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
            <button className={`btn w-11 shrink-0 px-0 ${fStar ? "border-accent bg-accent text-[#0a0a0a]" : ""}`} aria-label="Starred only" title="Starred only" aria-pressed={fStar} onClick={() => setFStar(!fStar)}><Star on={fStar} /></button>
          </div>
          <button className="btn btn-sm" disabled={!shown.length} onClick={() => play(shown)}><Play />Play {shown.length} {shown.length === 1 ? "clip" : "clips"}</button>
        </div>
        <ul className="divide-y divide-line lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {!shown.length && <li className="p-5 text-dim">{tags.length ? "No plays match these filters." : "No plays tagged yet."}</li>}
          {shown.map((t) => {
            const k = playType(t.type), p = t.player_id ? byId.get(t.player_id) : undefined;
            return (
              <li key={t.id} className={playing === t.id ? "bg-raise" : ""}>
                <div className="flex items-center">
                  <button className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 pl-3 text-left hover:bg-raise" onClick={() => play([t])}>
                    <span className="h-6 w-1 shrink-0 rounded-sm" style={{ background: k.color }} />
                    <span className="num w-6 shrink-0 text-right">{p ? p.jersey : "–"}</span>
                    <span className="shrink-0 text-sm font-semibold">{k.label}</span>
                    <span className="min-w-0 flex-1 py-1 text-sm leading-tight break-words text-dim">{t.note || p?.name}{t.source === "ai" && " (AI)"}</span>
                    <span className="stat text-sm text-dim">{clock(t.t)}</span>
                  </button>
                  {viewOnly ? <span className={`grid h-11 w-9 shrink-0 place-items-center text-accent-hi ${t.starred ? "" : "invisible"}`} title="Starred"><Star on /></span> : <><button aria-label={t.starred ? "Remove star" : "Star this play"} aria-pressed={!!t.starred} onClick={() => patch(t.id, { starred: t.starred ? 0 : 1 })}
                    className={`grid h-11 w-9 cursor-pointer place-items-center ${t.starred ? "text-accent-hi" : "text-dim hover:text-chalk"}`}><Star on={!!t.starred} /></button>
                  <button aria-label="Edit or delete this play" aria-expanded={open === t.id} onClick={() => setOpen(open === t.id ? null : t.id)} className="grid h-11 w-9 cursor-pointer place-items-center text-dim hover:text-chalk"><Dots /></button></>}
                </div>
                {open === t.id && <div className="grid gap-3 border-t border-line p-3">
                  <div className="grid grid-cols-2 gap-2">
                    <select aria-label="Player" className="field" value={t.player_id ?? ""} onChange={(e) => patch(t.id, { player_id: e.target.value })}>
                      <option value="">No player</option>{players.map((x) => <option key={x.id} value={x.id}>#{x.jersey} {x.name}</option>)}</select>
                    <select aria-label="Play type" className="field" value={t.type} onChange={(e) => patch(t.id, { type: e.target.value as PlayType })}>
                      {PLAY_TYPES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select>
                  </div>
                  {(["start", "end"] as const).map((edge) => <div key={edge} className="flex items-center gap-2">
                    <span className="w-24 text-sm text-dim capitalize">{edge} <span className="text-chalk tabular-nums">{t[edge].toFixed(1)}s</span></span>
                    <button className="btn btn-sm" aria-label={`Move ${edge} one second earlier`} onClick={() => patch(t.id, { [edge]: t[edge] - 1 })}>−1s</button>
                    <button className="btn btn-sm" aria-label={`Move ${edge} one second later`} onClick={() => patch(t.id, { [edge]: t[edge] + 1 })}>+1s</button>
                    <button className="btn btn-sm" onClick={() => patch(t.id, { [edge]: video.current!.currentTime })}>Use playhead</button></div>)}
                  <input aria-label="Coach's note" className="field" placeholder="Coach's note" defaultValue={t.note} maxLength={200}
                    onBlur={(e) => e.target.value !== t.note && patch(t.id, { note: e.target.value })} />
                  <details><summary className="cursor-pointer py-1.5 text-sm font-semibold hover:text-accent-hi">{t.spot_t != null ? "Player circled" : "Circle the player"}</summary>
                    <SpotPicker key={`${t.start}-${t.end}`} src={film} width={game.width} height={game.height} at={t.spot_t != null ? { t: t.spot_t, x: t.spot_x!, y: t.spot_y! } : null} on={t.spot_t != null} around={t.t - 1.5} start={t.start} end={t.end - 0.5} onChange={(spot) => patch(t.id, { spot })} /></details>
                  {!!albums?.length && <select aria-label="Add to a scouting album" className="field text-sm" value="" onChange={(e) => { const a = albums.find((x) => x.url === e.target.value); if (a) act(async () => { await api(a.url, "POST", { tag_id: t.id }); setFlash(`Added to ${a.name} for ${a.opponent}`); }); }}>
                    <option value="">Add to a scouting album</option>{albums.map((a) => <option key={a.url} value={a.url}>{a.opponent}: {a.name}</option>)}</select>}
                  <button className="btn btn-sm justify-self-start" onClick={() => act(async () => { await api(`/api/tags/${t.id}`, "DELETE"); setTags((x) => x.filter((y) => y.id !== t.id)); })}>Delete play</button>
                </div>}
              </li>
            );
          })}
        </ul>
        {find && <FindPlays game={game} find={find} player={!!player && !find.opponents} onStart={() => setGame({ ...game, ai_status: "running", ai_message: "Starting" })} />}
      </aside>

      {!viewOnly && <div data-bottom-bar className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-2 gap-2 border-t border-line bg-band px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden">
        <button type="button" className="btn aria-pressed:bg-white/14" aria-pressed={!sheet} onClick={() => { setSheet(false); stage.current?.scrollIntoView({ block: "start" }); }}>Tag</button>
        <button type="button" className="btn btn-go" aria-expanded={sheet} onClick={() => setSheet(!sheet)}>Export Reels</button></div>}
    </div>
    </div>
  );
}

function Breakdown({ tags, players, onPick }: { tags: Tag[]; players: Player[]; onPick: (p: string, t: PlayType | "") => void }) {
  const rows = [...players.map((p) => ({ id: p.id, name: `#${p.jersey} ${p.name}` })), { id: "none", name: "No player" }]
    .map((r) => ({ ...r, tags: tags.filter((t) => (t.player_id ?? "none") === r.id) })).filter((r) => r.tags.length)
    .sort((a, b) => b.tags.length - a.tags.length);
  if (!rows.length) return null;
  const cell = "num h-11 w-full cursor-pointer hover:bg-raise";
  return (
    <section className="panel min-w-0 overflow-hidden">
      <h2 className="h2 p-4">Coach breakdown</h2>
      <ul className="divide-y divide-line border-t border-line md:hidden">{rows.map((r) => <li key={r.id} className="px-4 py-3">
        <button className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 text-left font-semibold" onClick={() => onPick(r.id, "")}><span className="break-words">{r.name}</span><span className="shrink-0 text-sm text-dim tabular-nums">{r.tags.length} {r.tags.length === 1 ? "play" : "plays"}</span></button>
        <div className="mt-1 flex flex-wrap gap-1.5">{BUTTONS.map((p) => { const n = r.tags.filter((t) => t.type === p.id).length;
          return n ? <button key={p.id} className="chip px-2.5 tabular-nums" onClick={() => onPick(r.id, p.id)}><span className="font-medium text-dim">{p.label}</span>{n}</button> : null; })}</div></li>)}</ul>
      <div className="hidden overflow-x-auto md:block"><table className="w-full text-center">
        <thead><tr className="text-xs text-dim"><th className="sticky left-0 bg-panel px-4 py-2 text-left font-medium">Player</th>
          {BUTTONS.map((p) => <th key={p.id} className="px-1.5 font-medium whitespace-nowrap">{p.label}</th>)}<th className="px-3 font-medium">All</th></tr></thead>
        <tbody className="divide-y divide-line">{rows.map((r) => <tr key={r.id}><th className="sticky left-0 bg-panel px-4 text-left text-sm font-semibold whitespace-nowrap">{r.name}</th>
          {BUTTONS.map((p) => { const n = r.tags.filter((t) => t.type === p.id).length;
            return <td key={p.id}>{n ? <button className={cell} aria-label={`Show ${n} ${p.label} for ${r.name}`} onClick={() => onPick(r.id, p.id)}>{n}</button> : <span className="text-white/55 tabular-nums">0</span>}</td>; })}
          <td><button className={cell} aria-label={`Show all for ${r.name}`} onClick={() => onPick(r.id, "")}>{r.tags.length}</button></td></tr>)}</tbody>
      </table></div>
    </section>
  );
}

const CONTROL = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-md hover:bg-white/10";

/** Opens the reel builder for one player, starting with the jersey picked for tagging. In the header on desktop; opens from the bottom bar on phones. */
function Export({ players, tags, initial, open, onBuild, sample }: { sample: boolean; players: Player[]; tags: Tag[]; initial: string; open: boolean; onBuild: () => void }) {
  const [building, setBuilding] = useState<ReelKind | null>(null);
  const [id, setId] = useState(initial);
  const [said, setSaid] = useState("");
  const [made, setMade] = useState(false), { live, upgrade } = useAccount();
  const p = players.find((x) => x.id === id), plays = tags.filter((t) => t.player_id === id).length;
  const build = (kind: ReelKind) => { setSaid(""); setMade(false); setBuilding(kind); onBuild(); };
  const small = "md:h-9 md:px-3 md:text-sm";
  return (
    <>
    <section aria-labelledby="export-title" className={`grid min-w-0 gap-3 max-md:fixed max-md:inset-x-0 max-md:bottom-[calc(3.8rem+env(safe-area-inset-bottom))] max-md:z-30 max-md:rounded-t-lg max-md:border-t max-md:border-white/15 max-md:bg-panel max-md:p-4 max-md:shadow-[0_-1rem_3rem_#000] md:relative md:flex md:flex-wrap md:items-center md:gap-2 md:max-xl:order-last md:max-xl:basis-full ${open ? "" : "max-md:hidden"}`}>
      <div className="flex items-center gap-4"><h2 id="export-title" className="h2 md:sr-only">Export reels</h2>
        <select aria-label="Player to cut reels for" className="field min-w-0 flex-1 md:h-9 md:w-44 md:py-0 md:text-sm" value={id} onChange={(e) => { setId(e.target.value); setSaid(""); setMade(false); }}>
          <option value="">Choose a player</option>{players.map((x) => <option key={x.id} value={x.id}>#{x.jersey} {x.name}</option>)}</select></div>
      <div className="grid gap-2 md:flex md:flex-wrap">
        <button className={`btn btn-go ${small}`} disabled={!p} onClick={() => build("coach")}>Make 16:9 Coach Reel</button>
        <button className={`btn btn-go ${small}`} disabled={!p} onClick={() => build("social")}>Make 9:16 Social Reel</button>
        <button className={`btn ${small}`} disabled={!p} onClick={async () => {
          if (!live && !sample) return upgrade(PAGE_CLOSED);
          const url = `${location.origin}/p/${p!.slug}`; setMade(false);
          try { await navigator.clipboard.writeText(url); setSaid(`Copied the link to ${p!.name}'s page.`); } catch { setSaid(url); }
        }}>Copy Recruiting Page Link</button></div>
      <p className="text-sm text-dim md:hidden">{!players.length ? "Add players to the roster first." : !p ? "Choose a player to cut their reels." : plays ? `${plays} ${plays === 1 ? "play" : "plays"} tagged for #${p.jersey} in this game. You pick the clips next.` : `No plays tagged for #${p.jersey} in this game yet.`}</p>
      {/* Desktop: a note that drops below the buttons, so the film doesn't move. */}
      <div className="flex items-center gap-3 text-sm empty:hidden md:absolute md:top-full md:right-0 md:mt-2 md:max-w-full md:rounded-md md:border md:border-line md:bg-raise md:py-1 md:pr-1 md:pl-4 md:shadow-lg">
        {said && <><div className="min-w-0 flex-1 break-words"><span role="status">{said} {made && <Link className="underline" href={`/studio/${id}`}>See the reel</Link>}</span>{made && <BackgroundNote />}</div>
          <button type="button" className="h-9 cursor-pointer px-3 text-dim hover:text-chalk max-md:hidden" onClick={() => { setSaid(""); setMade(false); }}>Close</button></>}</div>
    </section>
    {/* Outside the section, which is hidden on phones until it's opened. */}
    {building && p && <ReelBuilder key={building} player={p} kind={building} onClose={() => setBuilding(null)} onMade={() => { setSaid(`Cutting ${p.name}'s ${building} reel.`); setMade(true); }} />}
    </>
  );
}
