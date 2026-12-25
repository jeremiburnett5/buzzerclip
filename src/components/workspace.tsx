"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client";
import { clock, PLAY_TYPES, playType, type Game, type Player, type PlayType, type Tag } from "@/lib/types";
import { Err, useSubmit } from "./forms";
import { Dots, Full, Pause, Play, Sound, Star } from "./icons";

const RULER = [2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1200];

export function Workspace({ initial, initialTags, players, ai, player = null }:
  { initial: Game; initialTags: Tag[]; players: Player[]; ai: number | null; player?: string | null }) {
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

  const patch = (id: string, b: Partial<Tag>) => act(async () => {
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

  useEffect(() => {
    if (game.status !== "ready") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest("input,select,textarea")) return;
      const v = video.current!;
      const k = PLAY_TYPES.find((p) => p.key === e.key);
      if (k) { if (!e.repeat) add(k.id); }
      else if (e.key === "ArrowLeft") v.currentTime -= e.shiftKey ? 1 : 5;
      else if (e.key === "ArrowRight") v.currentTime += e.shiftKey ? 1 : 5;
      else if (e.key === " " && !(e.target as HTMLElement).closest("button,a,video,summary")) { if (v.paused) v.play(); else v.pause(); }
      else return;
      if ((e.target as HTMLElement) !== v || k) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [add, game.status]);

  if (game.status !== "ready") return (
    <div className="panel grid justify-items-start gap-4 p-8">
      {game.status === "failed" ? <><h2 className="h2">This video didn&apos;t load</h2><p className="max-w-prose break-words text-dim">{game.error}</p></>
        : game.status === "recording" ? <><h2 className="h2">Recording not finished</h2><p className="text-dim">Go back to the camera, or build the game from the video saved so far.</p></>
          : <><h2 className="h2">Getting the video ready</h2><p className="text-dim" role="status">{game.step || "Waiting for the upload"}</p></>}
      {game.source === "live" && ["failed", "recording"].includes(game.status) && <div className="flex flex-wrap gap-3">
        {game.status === "recording" && <Link className="btn" href={`/live/${game.id}`}>Open camera</Link>}
        <button className="btn btn-go" onClick={() => act(async () => { await api(`/api/games/${game.id}/finish`, "POST"); setGame({ ...game, status: "processing" }); })}>Build from saved video</button></div>}
      <Err>{error}</Err>
    </div>
  );

  const sel = fPlayer && fPlayer !== "none" ? byId.get(fPlayer) : undefined;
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
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
      <Toolbar players={players} sel={sel} onPick={(id) => setFPlayer(id)} />
      <div className="grid min-w-0 grid-cols-1 gap-4">
        <section className="overflow-hidden rounded-lg bg-black" aria-label="Film">
          <div ref={stage} className="group/stage bg-black [&:fullscreen]:flex [&:fullscreen]:flex-col">
          <video ref={video} src={`/media/game/${game.id}`} playsInline preload="metadata" aria-label={game.title} onTimeUpdate={onTime} onClick={toggle}
            onPlay={() => setPaused(false)} onPause={() => setPaused(true)} onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
            className="block aspect-video max-h-[max(15rem,calc(100dvh-34rem))] w-full cursor-pointer bg-black group-[:fullscreen]/stage:aspect-auto group-[:fullscreen]/stage:max-h-none group-[:fullscreen]/stage:min-h-0 group-[:fullscreen]/stage:flex-1" />

          <div className="flex h-13 items-center gap-1 bg-panel px-2">
            <button type="button" className={CONTROL} onClick={toggle} aria-label={paused ? "Play" : "Pause"}>{paused ? <Play /> : <Pause />}</button>
            <p className="stat shrink-0 px-2">{clock(now)} <span className="text-dim">/ {clock(game.duration)}</span></p>
            <p className="min-w-0 flex-1 truncate px-2 text-sm text-dim">{cur && <><span className="font-semibold text-chalk">{playType(cur.type).label}</span>{cur.player_id && `, #${byId.get(cur.player_id)?.jersey} ${byId.get(cur.player_id)?.name}`}</>}</p>
            <button type="button" className={CONTROL} onClick={() => { video.current!.muted = !video.current!.muted; }} aria-label={muted ? "Turn sound on" : "Mute"}><Sound off={muted} /></button>
            <button type="button" className={CONTROL} onClick={fullscreen} aria-label="Full screen"><Full /></button>
          </div>

          <div className="relative h-24 cursor-pointer touch-none bg-[#060608] select-none" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); seek(e); }}
            onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e); }}>
            {Array.from({ length: Math.floor(game.duration / step) + 1 }, (_, i) => i * step).map((t) => <span key={t} className="pointer-events-none absolute inset-y-0 border-l border-line pl-1.5 font-mono text-xs leading-6 text-dim" style={{ left: pct(t) }}>
              {t / game.duration < 0.95 && clock(t)}</span>)}
            {shown.map((t) => <button key={t.id} type="button" aria-label={`${playType(t.type).label} at ${clock(t.t)}`} title={`${playType(t.type).label} ${clock(t.t)}`}
              onPointerDown={(e) => e.stopPropagation()} onClick={() => play([t])}
              className={`absolute top-7 bottom-2 min-w-1.5 cursor-pointer rounded-sm border-l-4 hover:brightness-125 ${playing === t.id ? "outline outline-chalk" : ""}`}
              style={{ left: pct(t.start), width: pct(t.end - t.start), borderColor: playType(t.type).color, background: `${playType(t.type).color}40` }} />)}
            <div className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-chalk" style={{ left: pct(now) }} />
          </div>
          </div>

          <div className="grid gap-2 bg-panel p-3" aria-label="Tag a play">
            <div className="strip" role="radiogroup" aria-label="Player for the next tag">
              {[null, ...players].map((p) => <button key={p?.id ?? "team"} type="button" role="radio" aria-checked={who === (p?.id ?? null)} title={p?.name ?? "No player"}
                onClick={() => setWho(p?.id ?? null)}
                className={`num h-10 min-w-10 shrink-0 cursor-pointer rounded-md px-2.5 text-lg transition-colors ${who === (p?.id ?? null) ? "bg-chalk text-ink" : "bg-white/7 hover:bg-white/14"}`}>{p?.jersey ?? "Team"}</button>)}
            </div>
            <div className="grid grid-cols-3 gap-1.5 md:grid-cols-9">
              {PLAY_TYPES.map((p) => <button key={p.id} type="button" onClick={() => add(p.id)} style={{ borderBottomColor: p.color }}
                className="flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-md border-b-3 bg-white/7 px-1 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-white/14 active:bg-white/20">
                {p.label}<kbd className="num hidden text-dim md:inline">{p.key}</kbd></button>)}
            </div>
            <p className="min-h-5 text-sm" role="status">{flash || <span className="text-dim">Pick a jersey, then tag right after the play. The clip reaches back a few seconds.</span>}</p>
            <Err>{error}</Err>
          </div>
        </section>

        <ul className="hidden flex-wrap gap-x-6 gap-y-2 text-sm text-dim md:flex" aria-label="Keyboard shortcuts">
          {[["1–9", "tag a play"], ["Space", "play or pause"], ["← →", "5 seconds"], ["Shift ← →", "1 second"]].map(([k, v]) => <li key={k}>
            <kbd className="mr-1.5 rounded border border-line bg-panel px-1.5 py-0.5 font-sans font-semibold text-chalk">{k}</kbd>{v}</li>)}
        </ul>

        <Breakdown tags={tags} players={players} onPick={(p, t) => { setFPlayer(p); setFType(t); setFStar(false); }} />
      </div>

      <aside className="panel min-w-0 lg:sticky lg:top-4 lg:flex lg:max-h-[calc(100dvh-2rem)] lg:flex-col">
        <div className="grid grid-cols-1 gap-2.5 border-b border-line p-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by player">
            <button className="chip" aria-pressed={!fPlayer} onClick={() => setFPlayer("")}>All</button>
            {players.filter((p) => p.id === fPlayer || tags.some((t) => t.player_id === p.id)).map((p) => <button key={p.id} className="chip num text-base" title={p.name} aria-label={`#${p.jersey} ${p.name}`} aria-pressed={fPlayer === p.id} onClick={() => setFPlayer(fPlayer === p.id ? "" : p.id)}>{p.jersey}</button>)}
            {tags.some((t) => !t.player_id) && <button className="chip" aria-pressed={fPlayer === "none"} onClick={() => setFPlayer(fPlayer === "none" ? "" : "none")}>No player</button>}
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by play">
            <button className="chip" aria-pressed={fStar} onClick={() => setFStar(!fStar)}><Star on={fStar} />Starred</button>
            {PLAY_TYPES.filter((p) => p.id === fType || tags.some((t) => t.type === p.id)).map((p) => <button key={p.id} className="chip" aria-pressed={fType === p.id} onClick={() => setFType(fType === p.id ? "" : p.id)}>{p.label}</button>)}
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
                  <button className="flex h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 pl-3 text-left hover:bg-raise" onClick={() => play([t])}>
                    <span className="h-6 w-1 shrink-0 rounded-sm" style={{ background: k.color }} />
                    <span className="num w-7 shrink-0 text-right text-lg">{p ? p.jersey : "–"}</span>
                    <span className="shrink-0 text-sm font-semibold">{k.label}</span>
                    <span className="min-w-0 flex-1 truncate text-sm text-dim">{t.note || p?.name}{t.source === "ai" && " (AI)"}</span>
                    <span className="stat text-sm text-dim">{clock(t.t)}</span>
                  </button>
                  <button aria-label={t.starred ? "Remove star" : "Star this play"} aria-pressed={!!t.starred} onClick={() => patch(t.id, { starred: t.starred ? 0 : 1 })}
                    className={`grid h-11 w-9 cursor-pointer place-items-center ${t.starred ? "text-accent-hi" : "text-dim hover:text-chalk"}`}><Star on={!!t.starred} /></button>
                  <button aria-label="Edit or delete this play" aria-expanded={open === t.id} onClick={() => setOpen(open === t.id ? null : t.id)} className="grid h-11 w-9 cursor-pointer place-items-center text-dim hover:text-chalk"><Dots /></button>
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
                  <button className="btn btn-sm justify-self-start" onClick={() => act(async () => { await api(`/api/tags/${t.id}`, "DELETE"); setTags((x) => x.filter((y) => y.id !== t.id)); })}>Delete play</button>
                </div>}
              </li>
            );
          })}
        </ul>
        <div className="grid gap-2 border-t border-line p-4 text-sm">
          <button className="btn" disabled={ai == null || game.ai_status === "running"} onClick={() => act(async () => { await api(`/api/games/${game.id}/detect`, "POST"); setGame({ ...game, ai_status: "running", ai_message: "Starting" }); })}>
            {game.ai_status === "running" ? "Finding plays" : "Auto-detect plays"}</button>
          <p className="text-dim" role="status">{ai == null ? "Not available yet. Tag plays by hand for now."
            : game.ai_status !== "idle" && game.ai_message ? game.ai_message : `Sends ${ai} still frames from this game to an AI service. Check the plays it adds.`}</p>
        </div>
      </aside>
    </div>
  );
}

function Breakdown({ tags, players, onPick }: { tags: Tag[]; players: Player[]; onPick: (p: string, t: PlayType | "") => void }) {
  const rows = [...players.map((p) => ({ id: p.id, name: `#${p.jersey} ${p.name}` })), { id: "none", name: "No player" }]
    .map((r) => ({ ...r, tags: tags.filter((t) => (t.player_id ?? "none") === r.id) })).filter((r) => r.tags.length)
    .sort((a, b) => b.tags.length - a.tags.length);
  if (!rows.length) return null;
  const cell = "num h-12 w-full cursor-pointer text-xl hover:bg-raise";
  return (
    <section className="panel min-w-0 overflow-hidden">
      <h2 className="h2 p-5">Coach breakdown</h2>
      <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-center">
        <thead><tr className="text-sm text-dim"><th className="sticky left-0 bg-panel px-5 py-2 text-left font-medium">Player</th>
          {PLAY_TYPES.map((p) => <th key={p.id} className="px-2 font-medium whitespace-nowrap"><span className="mr-1.5 inline-block size-2 rounded-sm" style={{ background: p.color }} />{p.label}</th>)}<th className="px-4 font-medium">All</th></tr></thead>
        <tbody className="divide-y divide-line">{rows.map((r) => <tr key={r.id}><th className="sticky left-0 max-w-44 truncate bg-panel px-5 text-left font-semibold">{r.name}</th>
          {PLAY_TYPES.map((p) => { const n = r.tags.filter((t) => t.type === p.id).length;
            return <td key={p.id}>{n ? <button className={cell} aria-label={`Show ${n} ${p.label} for ${r.name}`} onClick={() => onPick(r.id, p.id)}>{n}</button> : <span className="num text-xl text-white/55">0</span>}</td>; })}
          <td><button className={cell} aria-label={`Show all for ${r.name}`} onClick={() => onPick(r.id, "")}>{r.tags.length}</button></td></tr>)}</tbody>
      </table></div>
    </section>
  );
}

const CONTROL = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-md hover:bg-white/10";
const ACTIONS = { coach: "Make Coach Reel", social: "Make Social Reel", link: "Copy Recruiting Page Link" } as const;
const ASK = { coach: "Select a player to cut their reel", social: "Select a player to cut their reel", link: "Select a player to copy their page link" } as const;
type Action = keyof typeof ACTIONS;

/** Reel and link buttons. They work on the player picked in the filters, or ask for one. */
function Toolbar({ players, sel, onPick }: { players: Player[]; sel?: Player; onPick: (id: string) => void }) {
  const { busy, error, go } = useSubmit();
  const [ask, setAsk] = useState<Action | null>(null);
  const [said, setSaid] = useState<{ text: string; player: Player } | null>(null);
  const run = (a: Action, p: Player) => {
    setAsk(null); setSaid(null);
    go(async () => {
      if (a === "link") {
        const url = `${location.origin}/p/${p.slug}`;
        try { await navigator.clipboard.writeText(url); setSaid({ text: `Copied the link to ${p.name}'s page.`, player: p }); } catch { setSaid({ text: url, player: p }); }
        return;
      }
      await api(`/api/players/${p.id}/reels`, "POST", { kind: a });
      setSaid({ text: `Cutting ${p.name}'s ${a} reel.`, player: p });
    });
  };
  return (
    <section className="panel min-w-0 p-3 lg:col-span-2" aria-label="Reels and sharing">
      <div className="flex flex-wrap items-center gap-2">
        {(Object.keys(ACTIONS) as Action[]).map((a) => <button key={a} className={`btn grow sm:grow-0 ${a === "link" ? "" : "btn-go"}`} disabled={busy} aria-expanded={sel ? undefined : ask === a}
          onClick={() => { if (sel) run(a, sel); else { setSaid(null); setAsk(ask === a ? null : a); } }}>{ACTIONS[a]}</button>)}
        <p className="min-w-0 px-2 text-sm break-words text-dim empty:hidden max-sm:w-full" role="status">{said ? <>{said.text} <Link className="text-chalk underline" href={`/studio/${said.player.id}`}>Open {said.player.name}&apos;s reels</Link></>
          : sel ? <>For <span className="font-semibold text-chalk">#{sel.jersey} {sel.name}</span></> : null}</p>
        <Err>{error}</Err>
      </div>
      {ask && !sel && <div className="mt-3 rounded-md bg-raise p-4">
        <p className="mb-3 font-semibold">{ASK[ask]}</p>
        {players.length ? <div className="flex flex-wrap gap-2">{players.map((p) => <button key={p.id} className="chip h-11" onClick={() => { onPick(p.id); run(ask, p); }}><span className="num text-xl">{p.jersey}</span>{p.name}</button>)}</div>
          : <p className="text-dim">Add players to the roster first.</p>}
      </div>}
    </section>
  );
}
