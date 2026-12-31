"use client";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/client";
import { clock, defaultLook, INTRO, OUTRO, holdOf, playType, type Beat, type BuilderClip, type Framing, type Look, type Music, type Player, type ReelKind, type Transition } from "@/lib/types";
import { useGate } from "./account-ui";
import { Err, useSubmit } from "./forms";
import { Pause, Play, Star, Up } from "./icons";

type Row = BuilderClip & { on: boolean };
const FRAMES: [Framing, string, string][] = [["full", "Full Court", "Shows the whole court over a blurred background."], ["zoomed", "Zoomed", "Fills the screen and crops the sides. Best for close-up phone clips."]];

const JOINS: [Transition, string, string][] = [["cut", "Clean Cut", "Straight from one play to the next."], ["fade", "Quick Fade", "A quick dip to black between plays."], ["flash", "Flash", "A quick white flash between plays."]];
const GAME: [Music["game"], string][] = [["off", "Muted"], ["low", "Quiet"], ["full", "Full"]];

/** A row of choices where one is picked. */
function Pick<T extends string>({ label, name, value, options, onPick }: { label: string; name: string; value: T; options: readonly (readonly [T, string, string?])[]; onPick: (v: T) => void }) {
  const hint = options.find(([id]) => id === value)?.[2];
  return <fieldset className="min-w-0"><legend className="mb-2 font-semibold">{label}</legend>
    <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-full bg-ink p-1">{options.map(([id, text]) => <label key={id}
      className="grid h-10 cursor-pointer place-items-center rounded-full px-1 text-sm font-semibold whitespace-nowrap text-dim transition-colors hover:text-chalk has-checked:bg-white/14 has-checked:text-chalk has-focus-visible:outline-2 has-focus-visible:outline-accent-hi">
      <input type="radio" name={name} className="sr-only" value={id} checked={value === id} onChange={() => onPick(id)} />{text}</label>)}</div>
    {hint && <p className="mt-2 text-sm text-dim">{hint}</p>}</fieldset>;
}

const Switch = ({ label, hint, on, onFlip }: { label: string; hint: string; on: boolean; onFlip: (on: boolean) => void }) =>
  <label className="flex cursor-pointer items-start justify-between gap-4"><span><span className="block font-semibold">{label}</span><span className="mt-0.5 block text-sm text-dim">{hint}</span></span>
    <span className="relative mt-0.5 h-7 w-12 shrink-0 rounded-full bg-white/14 transition-colors has-checked:bg-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-hi">
      <input type="checkbox" role="switch" className="peer sr-only" checked={on} onChange={(e) => onFlip(e.target.checked)} /><span className="absolute top-1 left-1 size-5 rounded-full bg-white transition-transform duration-150 ease-out peer-checked:translate-x-5" /></span></label>;

/** The beats to choose from, with a listen button on each, the player's own song, and how loud everything is. */
function MusicPicker({ player, beats, song, onSong, value, onChange }: { player: string; beats: Beat[]; song: string | null; onSong: (title: string) => void; value: Music; onChange: (m: Music) => void }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [hearing, setHearing] = useState<string | null>(null), [take, setTake] = useState(0);
  const { busy, error, go } = useSubmit(), gate = useGate();
  useEffect(() => { if (audio.current) audio.current.volume = value.volume / 100; }, [value.volume, hearing]);
  const hear = (track: string) => { const a = audio.current!; if (hearing === track) { a.pause(); setHearing(null); return; }
    a.src = track === "song" ? `/media/song/${player}?${take}` : `/audio/beats/${beats.find((b) => b.id === track)!.file}`; a.volume = value.volume / 100; setHearing(track); a.play().catch(() => setHearing(null)); };
  const rows = [...beats.map((b) => ({ id: b.id, title: b.title, about: `${b.vibe} · ${b.bpm} BPM` })), ...(song ? [{ id: "song", title: song, about: "Your song" }] : [])];
  return (
    <div className="grid gap-4">
      <audio ref={audio} loop onError={() => setHearing(null)} />
      <ul className="overflow-hidden rounded-lg bg-ink" role="radiogroup" aria-label="Music">{rows.map((r) => <li key={r.id} className="flex items-center has-checked:bg-white/10">
        <label className="flex min-h-13 min-w-0 flex-1 cursor-pointer items-center gap-3 pl-3 hover:bg-white/5"><input type="radio" name="track" className="size-4 shrink-0 accent-accent" checked={value.track === r.id} onChange={() => onChange({ ...value, track: r.id })} />
          <span className="min-w-0"><span className="block truncate text-sm font-semibold">{r.title}</span><span className="block text-xs text-dim">{r.about}</span></span></label>
        <button type="button" className="grid size-12 shrink-0 cursor-pointer place-items-center text-dim hover:text-chalk" aria-label={`${hearing === r.id ? "Stop" : "Listen to"} ${r.title}`} aria-pressed={hearing === r.id} onClick={() => hear(r.id)}>{hearing === r.id ? <Pause /> : <Play />}</button></li>)}</ul>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><label className={`btn btn-sm focus-within:border-white/60 ${busy ? "opacity-60" : ""}`}>{busy ? "Adding your song" : song ? "Change Your Song" : "Upload Your Own"}
        <input type="file" accept=".mp3,.wav,.m4a,audio/mpeg,audio/wav,audio/mp4" className="sr-only" disabled={busy} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) go(() => gate(async () => {
          const r = await fetch(`/api/players/${player}/song?name=${encodeURIComponent(file.name)}`, { method: "PUT", body: file }).catch(() => { throw new Error("Could not reach the app. Check your connection."); }), j = await r.json().catch(() => ({}));
          if (!r.ok) throw new ApiError(j.error ?? "The song didn't upload. Try again.", j.code);
          audio.current?.pause(); setHearing(null); setTake(take + 1); onSong(j.title); onChange({ ...value, track: "song" });
        })); }} /></label>
        <p className="min-w-40 flex-1 text-sm text-dim">Uploaded songs may be muted on TikTok or Instagram.</p></div>
      <Err>{error}</Err>
      <label className="grid gap-2"><span className="flex justify-between font-semibold">Music Volume<span className="text-sm text-dim tabular-nums">{value.volume}%</span></span>
        <input type="range" min={0} max={100} step={5} value={value.volume} onChange={(e) => onChange({ ...value, volume: Number(e.target.value) })} className="h-6 w-full cursor-pointer accent-accent" /></label>
      <Pick label="Game Audio" name="game-audio" value={value.game} options={GAME} onPick={(game) => onChange({ ...value, game })} />
    </div>
  );
}

/** Last look before a reel is cut: which plays, in what order, and how long each one runs. */
export function ReelBuilder({ player, kind, onClose, onMade }: { player: Player; kind: ReelKind; onClose: () => void; onMade: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [look, setLook] = useState<Look>(() => defaultLook(kind)), change = (b: Partial<Look>) => setLook((x) => ({ ...x, ...b }));
  const [sounds, setSounds] = useState<{ beats: Beat[]; song: string | null }>({ beats: [], song: null });
  const [picks, setPicks] = useState<string[]>([]);
  const [tab, setTab] = useState<"plays" | "style">("plays");  // phones show one side at a time
  const [said, setSaid] = useState("");
  const { busy, error, go, setError } = useSubmit(), gate = useGate();
  const [pass, setPass] = useState<{ passes: number; unlocked: string[] }>({ passes: 0, unlocked: [] });
  const name = kind === "coach" ? "16:9 Coach Reel" : "9:16 Social Reel";

  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    let live = true;
    api<{ clips: BuilderClip[]; picks: string[]; beats: Beat[]; song: string | null; passes: number; unlocked: string[] }>(`/api/players/${player.id}/clips?kind=${kind}`)
      .then((r) => { if (live) { setPass(r); setSounds(r); setPicks(r.picks); if (kind === "social") setLook((x) => ({ ...x, music: { track: r.beats[0].id, volume: 80, game: "low" } })); setRows(r.clips.map((c) => ({ ...c, on: r.picks.includes(c.id) }))); } }, (e: Error) => { if (live) setError(e.message); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player.id, kind]);

  const on = rows?.filter((r) => r.on) ?? [];
  const total = on.reduce((n, r) => n + r.end - r.start + (look.framing === "zoomed" && r.off_zoom ? 0 : holdOf(r)), 0) + (on.length ? INTRO[kind] + OUTRO : 0);
  const games = new Set(rows?.map((r) => r.game_id)).size > 1;
  const set = (id: string, b: Partial<Row>) => setRows((x) => x!.map((r) => (r.id === id ? { ...r, ...b } : r)));
  const move = (i: number, by: number, button: HTMLElement) => {
    const to = i + by;
    if (!rows || to < 0 || to >= rows.length) return;
    const next = [...rows];
    [next[i], next[to]] = [next[to], next[i]];
    setRows(next); setSaid(`${playType(rows[i].type).label} is now ${to + 1} of ${rows.length}`);
    // Moving a row in the page can drop keyboard focus.
    requestAnimationFrame(() => button.focus());
  };
  const locked = [...new Map(on.filter((r) => !pass.unlocked.includes(r.game_id)).map((r) => [r.game_id, r.title])).values()];
  const make = () => go(() => gate(async () => {
    await api(`/api/players/${player.id}/reels`, "POST", { kind, ...look, clips: on.map(({ id, start, end }) => ({ id, start, end })) });
    onMade(); close();
  }));
  // Browsers can hold back the dialog's own close event, so buttons don't wait for it. Escape still uses it.
  const close = () => { dialog.current?.close(); onClose(); };

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="builder-title" className="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-panel text-chalk backdrop:bg-black/75 open:flex open:flex-col sm:m-auto sm:h-fit sm:max-h-[88dvh] sm:max-w-2xl lg:max-w-6xl sm:rounded-lg sm:border sm:border-white/10">
      <header className="grid gap-4 border-b border-line p-4 sm:p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0"><h2 id="builder-title" className="text-xl leading-tight font-bold tracking-[-0.02em]">{name}</h2><p className="mt-0.5 text-sm break-words text-dim">#{player.jersey} {player.name}</p></div>
          <button type="button" className="btn btn-sm shrink-0" onClick={close}>Close</button></div>
        <div className="grid grid-cols-2 gap-1 rounded-full bg-ink p-1 lg:hidden" role="tablist" aria-label="Reel settings">{([["plays", "Plays"], ["style", "Style and Music"]] as const).map(([id, text]) =>
          <button key={id} type="button" role="tab" aria-selected={tab === id} aria-controls={`builder-${id}`} onClick={() => setTab(id)} className="h-10 cursor-pointer rounded-full text-sm font-semibold text-dim transition-colors hover:text-chalk aria-selected:bg-white/14 aria-selected:text-chalk">{text}</button>)}</div>
      </header>

      <div className="flex min-h-0 flex-1 lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[minmax(0,1fr)]">
      <div id="builder-plays" className={`min-w-0 flex-1 overflow-y-auto overscroll-contain ${tab === "plays" ? "" : "max-lg:hidden"}`}>
        {!!rows?.length && <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 sm:px-5"><p className="mr-auto text-sm text-dim max-sm:sr-only">Plays run from top to bottom.</p>
          <button type="button" className="btn btn-sm" onClick={() => setRows((x) => x!.map((r) => ({ ...r, on: picks.includes(r.id) })))}>Best Plays</button>
          <button type="button" className="btn btn-sm" onClick={() => setRows((x) => x!.map((r) => ({ ...r, on: false })))}>Clear</button></div>}
        {!rows && !error && <p className="p-5 text-dim" role="status">Loading plays</p>}
        {rows && !rows.length && <p className="p-5 text-dim">No plays are tagged for {player.name} yet. Pick jersey {player.jersey} under the film, then tap a play type right after each play.</p>}
        <ul className="divide-y divide-line">
          {rows?.map((r, i) => {
            const k = playType(r.type), what = `${k.label} at ${clock(r.t)}`;
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-x-3 px-4 py-2 sm:flex-nowrap sm:px-5">
                <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input type="checkbox" className="size-5 shrink-0 accent-accent" checked={r.on} onChange={() => set(r.id, { on: !r.on })} aria-label={`Include ${what}`} />
                  <span className={`min-w-0 flex-1 ${r.on ? "" : "opacity-60"}`}>
                    <span className="flex items-center gap-1.5 font-semibold"><span className="size-2 shrink-0 rounded-full" style={{ background: k.color }} />{k.label}{!!r.starred && <span className="text-accent-hi" title="Starred"><Star on /></span>}</span>
                    <span className="block text-sm break-words text-dim tabular-nums">{clock(r.t)} · {Number((r.end - r.start).toFixed(1))}s{games && ` · ${r.title}`}</span></span></label>
                <div className="order-last flex basis-full gap-6 pt-1 pb-1.5 pl-8 sm:order-none sm:basis-auto sm:gap-4 sm:p-0">
                  {(["start", "end"] as const).map((edge) => {
                    const to = (by: number) => Math.min(r.length, Math.max(0, r[edge] + by));
                    const ok = (by: number) => { const n = to(by); return Math.abs(n - r[edge]) > 0.05 && (edge === "start" ? r.end - n : n - r.start) >= 1; };
                    return <div key={edge} role="group" aria-label={`${edge === "start" ? "Start" : "End"} of ${what}`} className="flex items-center gap-1">
                      <span className="mr-1 text-xs text-dim capitalize">{edge}</span>
                      {[-1, 1].map((by) => <button key={by} type="button" className={STEP} disabled={!ok(by)} aria-label={`Move ${edge} one second ${by < 0 ? "earlier" : "later"}`} onClick={() => set(r.id, { [edge]: to(by) })}>{by < 0 ? "−1s" : "+1s"}</button>)}</div>;
                  })}</div>
                <div className="flex">
                  {[-1, 1].map((by) => { const end = by < 0 ? i === 0 : i === rows.length - 1; return <button key={by} type="button" aria-disabled={end} aria-label={`Move ${what} ${by < 0 ? "up" : "down"}`} onClick={(e) => move(i, by, e.currentTarget)}
                    className={`grid h-11 w-9 place-items-center rounded-md ${end ? "opacity-30" : "cursor-pointer text-dim hover:bg-white/10 hover:text-chalk"} ${by > 0 ? "[&_svg]:rotate-180" : ""}`}><Up /></button>; })}</div>
              </li>);
          })}
        </ul>
        <p className="sr-only" role="status">{said}</p>
      </div>
      <div id="builder-style" className={`grid min-w-0 flex-1 content-start gap-6 overflow-y-auto overscroll-contain p-4 sm:p-5 lg:border-l lg:border-line ${tab === "style" ? "" : "max-lg:hidden"}`}>
        {kind === "social" && <Pick label="Framing" name="framing" value={look.framing} options={FRAMES} onPick={(framing) => change({ framing })} />}
        <Pick label="Between Plays" name="transition" value={look.transition} options={JOINS} onPick={(transition) => change({ transition })} />
        <Switch label="Play Labels" hint={kind === "coach" ? `A small “#${player.jersey} · 3PT” in the corner of each play.` : "Name, number and play type at the top of each clip."} on={look.labels} onFlip={(labels) => change({ labels })} />
        <Switch label="Music" hint={kind === "coach" ? "Off by default. College coaches prefer clean game audio." : "A beat under the whole reel. It fades in and out by itself."} on={!!look.music}
          onFlip={(yes) => change({ music: yes && sounds.beats.length ? { track: sounds.beats[0].id, volume: 80, game: "low" } : null })} />
        {look.music && <MusicPicker player={player.id} beats={sounds.beats} song={sounds.song} onSong={(song) => setSounds((x) => ({ ...x, song }))} value={look.music} onChange={(music) => change({ music })} />}
      </div>
      </div>

      <footer className="grid gap-3 border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5">
        <p className="flex flex-wrap justify-between gap-x-4 text-sm"><span className="font-semibold tabular-nums" role="status">{on.length} {on.length === 1 ? "clip" : "clips"} · ~{clock(Math.round(total))}</span>
          <span className="text-dim">Includes a {INTRO[kind]}s intro and a {OUTRO}s end card</span></p>
        {!!locked.length && locked.length <= pass.passes && <p className="text-sm text-dim">This uses your First-Game Pass on {locked.join(" and ")}. More reels from {locked.length === 1 ? "that game" : "those games"} are included.</p>}
        <Err>{error}</Err>
        <button type="button" className="btn btn-go w-full" disabled={busy || !on.length} onClick={make}>Export {name}</button>
      </footer>
    </dialog>
  );
}

const STEP = "h-9 w-11 cursor-pointer rounded-md bg-white/7 text-sm font-semibold tabular-nums transition-colors hover:bg-white/14 disabled:cursor-not-allowed disabled:opacity-35";
