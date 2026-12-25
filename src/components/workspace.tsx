"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client";
import { clock, PLAY_TYPES, playType, type Game, type Player, type PlayType, type Tag } from "@/lib/types";
import { Err } from "./forms";
import { ReelButtons } from "./reels";

export function Workspace({ initial, initialTags, players, ai }: { initial: Game; initialTags: Tag[]; players: Player[]; ai: number | null }) {
  const [game, setGame] = useState(initial);
  const [tags, setTags] = useState(initialTags);
  const [who, setWho] = useState<string | null>(null);        // player the next tag goes to
  const [fPlayer, setFPlayer] = useState("");                  // "" all, "none" untagged
  const [fType, setFType] = useState<PlayType | "">("");
  const [open, setOpen] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState("");
  const video = useRef<HTMLVideoElement>(null);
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
  const shown = tags.filter((t) => (!fType || t.type === fType) && (!fPlayer || (fPlayer === "none" ? !t.player_id : t.player_id === fPlayer)));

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
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="grid min-w-0 grid-cols-1 gap-4">
        <video ref={video} src={`/media/game/${game.id}`} controls playsInline preload="metadata" onTimeUpdate={onTime}
          className="max-h-[62vh] w-full rounded-lg bg-black" />

        <div className="relative h-9 cursor-pointer rounded bg-panel" onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          video.current!.currentTime = ((e.clientX - r.left) / r.width) * game.duration;
        }}>
          {shown.map((t) => <button key={t.id} type="button" aria-label={`${playType(t.type).label} at ${clock(t.t)}`} title={`${playType(t.type).label} ${clock(t.t)}`}
            onClick={(e) => { e.stopPropagation(); play([t]); }}
            className="absolute inset-y-1 w-1.5 -translate-x-1/2 cursor-pointer rounded-sm hover:w-2.5" style={{ left: `${(t.t / game.duration) * 100}%`, background: playType(t.type).color }} />)}
          <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-chalk" style={{ left: `${(now / game.duration) * 100}%` }} />
        </div>

        <section className="panel grid gap-4 p-4" aria-label="Tag a play">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Player for the next tag">
            {[null, ...players].map((p) => <button key={p?.id ?? "team"} type="button" role="radio" aria-checked={who === (p?.id ?? null)} title={p?.name ?? "No player"}
              onClick={() => setWho(p?.id ?? null)}
              className={`num h-11 min-w-11 cursor-pointer rounded-md border px-3 text-xl ${who === (p?.id ?? null) ? "border-chalk bg-chalk text-ink" : "border-line bg-ink hover:border-dim"}`}>{p?.jersey ?? "Team"}</button>)}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {PLAY_TYPES.map((p) => <button key={p.id} type="button" onClick={() => add(p.id)} style={{ borderColor: p.color }}
              className="flex h-14 cursor-pointer items-center justify-center gap-2 rounded-md border-2 bg-ink font-semibold hover:bg-raise active:bg-line">
              {p.label}<kbd className="num hidden text-dim sm:inline">{p.key}</kbd></button>)}
          </div>
          <p className="min-h-5 text-sm text-dim" role="status">{flash || "Pick a jersey, then hit a play button right after it happens. The clip reaches back a few seconds for you."}</p>
          <Err>{error}</Err>
        </section>

        <Breakdown tags={tags} players={players} onPick={(p, t) => { setFPlayer(p); setFType(t); }} />
      </div>

      <aside className="panel min-w-0 lg:sticky lg:top-4 lg:flex lg:max-h-[calc(100dvh-2rem)] lg:flex-col">
        <div className="grid gap-3 border-b border-line p-4">
          <div className="grid grid-cols-2 gap-2">
            <select aria-label="Filter by player" className="field" value={fPlayer} onChange={(e) => setFPlayer(e.target.value)}>
              <option value="">All players</option><option value="none">No player</option>
              {players.map((p) => <option key={p.id} value={p.id}>#{p.jersey} {p.name}</option>)}</select>
            <select aria-label="Filter by play" className="field" value={fType} onChange={(e) => setFType(e.target.value as PlayType | "")}>
              <option value="">All plays</option>{PLAY_TYPES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
          </div>
          <button className="btn" disabled={!shown.length} onClick={() => play(shown)}>Play {shown.length} {shown.length === 1 ? "clip" : "clips"}</button>
          {sel && <ReelButtons playerId={sel.id} name={sel.name} link />}
        </div>
        <ul className="divide-y divide-line lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {!shown.length && <li className="p-5 text-dim">{tags.length ? "No plays match this filter." : "No plays tagged yet."}</li>}
          {shown.map((t) => {
            const k = playType(t.type), p = t.player_id ? byId.get(t.player_id) : undefined;
            return (
              <li key={t.id} className={playing === t.id ? "bg-raise" : ""}>
                <div className="flex items-center gap-1 pr-2">
                  <button className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 px-4 py-2 text-left hover:bg-raise" onClick={() => play([t])}>
                    <span className="h-8 w-1.5 shrink-0 rounded-sm" style={{ background: k.color }} />
                    <span className="num w-8 shrink-0 text-xl">{p ? p.jersey : "–"}</span>
                    <span className="min-w-0 flex-1"><span className="block font-semibold">{k.label}</span>
                      <span className="block truncate text-sm text-dim">{t.note || p?.name || "No player"}{t.source === "ai" && " (AI)"}</span></span>
                    <span className="num text-lg text-dim">{clock(t.t)}</span>
                  </button>
                  <button aria-label={t.starred ? "Remove star" : "Star this play"} aria-pressed={!!t.starred} onClick={() => patch(t.id, { starred: t.starred ? 0 : 1 })}
                    className={`h-11 w-10 cursor-pointer text-xl ${t.starred ? "text-[#ffb020]" : "text-dim hover:text-chalk"}`}>{t.starred ? "★" : "☆"}</button>
                  <button aria-expanded={open === t.id} onClick={() => setOpen(open === t.id ? null : t.id)} className="h-11 cursor-pointer px-2 text-sm font-semibold text-dim hover:text-chalk">Edit</button>
                </div>
                {open === t.id && <div className="grid gap-3 px-4 pb-4">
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
        <div className="border-t border-line p-4 text-sm">
          {ai == null ? <p className="text-dim">AI play finding is off. Add an <code>ANTHROPIC_API_KEY</code> to turn it on.</p>
            : <div className="grid gap-2">
              <button className="btn" disabled={game.ai_status === "running"} onClick={() => act(async () => { await api(`/api/games/${game.id}/detect`, "POST"); setGame({ ...game, ai_status: "running", ai_message: "Starting" }); })}>
                {game.ai_status === "running" ? game.ai_message : "Find plays with AI"}</button>
              <p className="text-dim">{game.ai_status === "done" || game.ai_status === "failed" ? game.ai_message : `Sends ${ai} still frames to the AI service, billed to your key.`}</p></div>}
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
  const cell = "num h-11 w-full cursor-pointer text-xl hover:bg-raise";
  return (
    <section className="panel overflow-x-auto">
      <h2 className="h2 p-4">Coach breakdown</h2>
      <table className="w-full min-w-[540px] text-center">
        <thead><tr className="border-b border-line text-sm text-dim"><th className="px-4 py-2 text-left font-medium">Player</th>
          {PLAY_TYPES.map((p) => <th key={p.id} className="px-2 font-medium"><span className="mr-1.5 inline-block size-2 rounded-sm" style={{ background: p.color }} />{p.label}</th>)}<th className="px-2 font-medium">All</th></tr></thead>
        <tbody className="divide-y divide-line">{rows.map((r) => <tr key={r.id}><th className="px-4 text-left font-semibold">{r.name}</th>
          {PLAY_TYPES.map((p) => { const n = r.tags.filter((t) => t.type === p.id).length;
            return <td key={p.id}>{n ? <button className={cell} aria-label={`Show ${n} ${p.label} for ${r.name}`} onClick={() => onPick(r.id, p.id)}>{n}</button> : <span className="text-dim">0</span>}</td>; })}
          <td><button className={cell} aria-label={`Show all for ${r.name}`} onClick={() => onPick(r.id, "")}>{r.tags.length}</button></td></tr>)}</tbody>
      </table>
    </section>
  );
}
