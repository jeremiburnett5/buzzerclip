"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { clock, PLAY_TYPES, playType, type Game, type Player, type PlayType, type Tag } from "@/lib/types";
import { Err } from "./forms";

const CHUNK_MS = 30_000;
type Job = { run: () => Promise<unknown>; label: string };

export function Sideline({ game, players, from, player = null }: { game: Game; players: Player[]; player?: string | null; from: { idx: number; at: number } }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "live" | "saving">("idle");
  const [error, setError] = useState("");
  const [who, setWho] = useState(player);
  const [elapsed, setElapsed] = useState(0);
  const [waiting, setWaiting] = useState(0);
  const [last, setLast] = useState<{ id: string | null; text: string } | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const idx = useRef(from.idx);
  const zero = useRef(0);
  const jobs = useRef<Job[]>([]);
  const pump = useRef<Promise<void> | null>(null);

  // Everything goes through one queue that keeps trying, so weak gym wifi delays saves instead of losing them.
  const push = useCallback((j: Job) => {
    jobs.current.push(j);
    setWaiting(jobs.current.length);
    pump.current ??= (async () => {
      while (jobs.current.length) {
        try { await jobs.current[0].run(); jobs.current.shift(); setError(""); }
        catch (e) { setError(`${(e as Error).message} Still trying to save.`); await new Promise((r) => setTimeout(r, 2500)); }
        setWaiting(jobs.current.length);
      }
      pump.current = null;
    })();
  }, []);

  const time = () => (performance.now() - zero.current) / 1000;

  const startChunk = useCallback(() => {
    const type = ["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
    const r = new MediaRecorder(stream.current!, { mimeType: type, videoBitsPerSecond: 5_000_000 });
    const parts: Blob[] = [], n = idx.current++, started = time();
    r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    r.onstop = () => {
      const blob = new Blob(parts, { type: r.mimeType });
      if (blob.size) push({ label: "video", run: async () => {
        const res = await fetch(`/api/games/${game.id}/segments?idx=${n}&started=${started.toFixed(3)}`, { method: "PUT", body: blob, headers: { "Content-Type": blob.type } })
          .catch(() => { throw new Error("No connection."); });
        if (!res.ok) throw new Error("The video chunk was not saved.");
      } });
    };
    r.start();
    return r;
  }, [game.id, push]);

  const stopAll = useCallback(() => {
    clearInterval(timer.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);
  useEffect(() => () => { if (rec.current?.state === "recording") rec.current.stop(); stopAll(); }, [stopAll]);

  useEffect(() => {
    if (state === "idle") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [state]);

  useEffect(() => {
    if (state !== "live") return;
    const t = setInterval(() => setElapsed(time()), 500);
    let lock: WakeLockSentinel | undefined;
    const keep = () => { if (document.visibilityState === "visible") navigator.wakeLock?.request("screen").then((l) => { lock = l; }).catch(() => {}); };
    keep();
    document.addEventListener("visibilitychange", keep);
    return () => { clearInterval(t); lock?.release(); document.removeEventListener("visibilitychange", keep); };
  }, [state]);

  const start = async () => {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined")
      return setError("Phones only allow the camera on a secure address. Start the app with npm run dev:phone and open the https link.");
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
      video.current!.srcObject = stream.current;
      zero.current = performance.now() - from.at * 1000;
      rec.current = startChunk();
      timer.current = setInterval(() => {
        const old = rec.current!;
        // The next chunk starts before the old one stops, so no play falls in a gap.
        try { rec.current = startChunk(); old.stop(); } catch { old.stop(); rec.current = startChunk(); }
      }, CHUNK_MS);
      stream.current.getVideoTracks()[0].onended = () => setError("The camera stopped. Finish the game to keep what was recorded.");
      setState("live");
    } catch (e) {
      stopAll();
      setError((e as Error).name === "NotAllowedError" ? "Camera access was blocked. Allow it in your browser settings and try again." : `The camera didn't start: ${(e as Error).message}`);
    }
  };

  const tag = (type: PlayType) => {
    const t = time(), p = players.find((x) => x.id === who);
    const text = `${playType(type).label}${p ? ` #${p.jersey}` : ""} at ${clock(t)}`;
    navigator.vibrate?.(30);
    setLast({ id: null, text });
    push({ label: "tag", run: async () => {
      const r = await api<{ tag: Tag }>(`/api/games/${game.id}/tags`, "POST", { type, t, player_id: who });
      setLast((l) => (l?.text === text ? { id: r.tag.id, text } : l));
    } });
  };

  const finish = async () => {
    setState("saving");
    clearInterval(timer.current);
    const r = rec.current;
    if (r?.state === "recording") await new Promise<void>((ok) => { r.addEventListener("stop", () => ok()); r.stop(); });
    stopAll();
    while (pump.current) await pump.current;
    try { await api(`/api/games/${game.id}/finish`, "POST"); router.replace(`/games/${game.id}${player ? `?player=${player}` : ""}`); }
    catch (e) { setError((e as Error).message); setState("idle"); }
  };

  return (
    <main className="flex h-dvh flex-col bg-black landscape:flex-row">
      <div className="relative min-h-0 flex-1">
        <video ref={video} autoPlay muted playsInline className="absolute inset-0 h-full w-full object-contain" />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 bg-black/60 p-3">
          <div className="min-w-0"><p className="truncate font-semibold">{game.title}</p>
            <p className="text-sm" role="status">{state === "saving" ? `Saving, ${waiting} left` : waiting ? `${waiting} waiting to save` : state === "live" ? "All saved" : "Not recording"}</p></div>
          {state === "live" && <p className="num flex items-center gap-2 text-2xl"><span className="size-3 animate-pulse rounded-full bg-[#b4535a]" />{clock(elapsed)}</p>}
        </div>
        {state !== "live" && <div className="absolute inset-0 grid place-content-center justify-items-center gap-4 p-6 text-center">
          <button className="btn btn-go h-16 px-8 text-xl" disabled={state === "saving"} onClick={start}>{state === "saving" ? "Saving game" : from.idx ? "Resume recording" : "Start recording"}</button></div>}
        {error && <div className="absolute inset-x-0 bottom-0 bg-black/80 p-3"><Err>{error}</Err></div>}
      </div>
      <div className="grid gap-3 overflow-y-auto bg-ink p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] landscape:w-[340px] landscape:content-start">
        <div className="flex gap-2 overflow-x-auto landscape:flex-wrap" role="radiogroup" aria-label="Player">
          {[null, ...players].map((p) => <button key={p?.id ?? "team"} role="radio" aria-checked={who === (p?.id ?? null)} aria-label={p ? `#${p.jersey} ${p.name}` : "Team"} onClick={() => setWho(p?.id ?? null)}
            className={`num h-14 min-w-14 shrink-0 rounded-md border px-3 text-2xl ${who === (p?.id ?? null) ? "border-chalk bg-chalk text-ink" : "border-line bg-panel"}`}>{p?.jersey ?? "Team"}</button>)}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {PLAY_TYPES.map((p) => <button key={p.id} disabled={state !== "live"} onClick={() => tag(p.id)} style={{ borderColor: p.color }}
            className="h-16 touch-manipulation rounded-md border-2 bg-raise text-lg font-semibold active:bg-chalk active:text-ink disabled:opacity-35">{p.label}</button>)}
        </div>
        <div className="flex min-h-11 items-center justify-between gap-3">
          <p className="text-sm text-dim" role="status">{last?.text ?? "Tap a jersey, then the play."}
            {last?.id && <button className="ml-2 min-h-11 px-2 font-semibold text-chalk underline" onClick={() => { const id = last.id!; setLast(null); push({ label: "undo", run: () => api(`/api/tags/${id}`, "DELETE") }); }}>Undo</button>}</p>
          <button className="btn" disabled={state !== "live"} onClick={finish}>Finish game</button>
        </div>
      </div>
    </main>
  );
}
