"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, sendFilm } from "@/lib/client";
import type { Player } from "@/lib/types";
import { useGate } from "./account-ui";
import { ContactFields, Err, Field, RecruitingFields, useSubmit } from "./forms";

/** Step 1 is a name, a number and film. The recruiting details are optional and come while the film uploads. */
export function AthleteForm({ code }: { code: string }) {
  const router = useRouter();
  const { busy, error, go } = useSubmit(), gate = useGate();
  const [film, setFilm] = useState<File | null>(null);
  const [player, setPlayer] = useState("");                    // kept, so trying again after an error doesn't make a second profile
  const [game, setGame] = useState("");
  const [sent, setSent] = useState(0);
  const [upload, setUpload] = useState<"sending" | "done" | "failed">("sending");
  const room = `/games/${game}?player=${player}`;

  useEffect(() => {
    if (!game || upload !== "sending") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [game, upload]);

  const send = async (id: string) => {
    setUpload("sending"); setSent(0);
    try { await sendFilm(id, film!, setSent); setUpload("done"); } catch { setUpload("failed"); }
  };

  if (game) return (
    <div className="grid gap-5">
      <h1 className="h1">{upload === "done" ? "Your film is in" : upload === "failed" ? "The upload stopped" : "Uploading your film"}</h1>
      <section className="panel grid gap-4 p-5" aria-label="Upload">
        <div className="h-2 overflow-hidden rounded-full bg-ink" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(sent * 100)} aria-label="Upload"><div className="h-full bg-accent" style={{ width: `${sent * 100}%` }} /></div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="tabular-nums" role="status">{upload === "done" ? "Open the film room and tap your first play." : upload === "failed" ? "Check your connection and try again." : `${Math.round(sent * 100)}% uploaded. Keep this page open.`}</p>
          {upload === "failed" ? <button className="btn btn-go" onClick={() => send(game)}>Try again</button>
            : <button className="btn btn-go" disabled={upload !== "done"} onClick={() => router.push(room)}>Open Film Room</button>}</div>
      </section>
      <section className="panel p-5"><h2 className="h2">Add recruiting details for college matches</h2>
        <p className="mt-1 mb-5 text-dim">Optional. You can also do this later from your player page.</p>
        <RecruitingForm id={player} team="" onDone={upload === "done" ? () => router.push(room) : undefined} /></section>
    </div>
  );

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const later = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === "later", b = Object.fromEntries(new FormData(e.currentTarget));
      go(() => gate(async () => {
        if (!later && !film) throw new Error("Choose your game film first.");
        let id = player;
        if (!id) setPlayer(id = (await api<{ id: string }>("/api/athletes", "POST", { name: b.name, jersey: b.jersey, code: b.code })).id);
        else await api(`/api/players/${id}`, "PATCH", { name: b.name, jersey: b.jersey });
        if (later) return router.push(`/athlete/${id}`);
        const { team } = await api<{ team: string }>(`/api/players/${id}`);
        const added = await api<{ id: string }>("/api/games", "POST", { team_id: team, source: "upload", title: "First game", size: film!.size });
        setGame(added.id); send(added.id);
      }));
    }}>
      <h1 className="h1">Build your first reel</h1>
      <p className="mt-1 mb-6 text-dim">A name, a number and a game. That&apos;s all you need to start.</p>
      <div className="panel grid grid-cols-[minmax(0,1fr)_6rem] gap-4 p-5">
        <Field label="Player name" name="name" required maxLength={60} autoComplete="off" />
        <Field label="Jersey #" name="jersey" required inputMode="numeric" pattern="#?[0-9]{1,2}" title="A number from 0 to 99" maxLength={3} autoComplete="off" />
        <label className="col-span-full grid cursor-pointer place-items-center gap-1 rounded-lg border border-dashed border-white/25 bg-ink px-5 py-10 text-center transition-colors focus-within:border-accent-hi hover:border-white/50">
          <span className="max-w-full font-semibold break-words">{film ? film.name : "Choose your game film"}</span>
          <span className="text-sm text-dim">{film ? "Tap to pick a different file" : "MP4 or MOV from Hudl, a camera or your phone"}</span>
          <input type="file" accept="video/*,.mkv,.mts,.m2ts" className="sr-only" onChange={(e) => setFilm(e.target.files?.[0] ?? null)} /></label>
        <details className="col-span-full" open={!!code}><summary className="cursor-pointer text-sm text-dim underline hover:text-chalk">Have a promo code?</summary>
          <Field label="Promo code" name="code" maxLength={20} defaultValue={code} autoComplete="off" className="mt-3 block max-w-60" style={{ textTransform: "uppercase" }} /><p className="mt-2 text-sm text-dim">Takes $2 off a First-Game Pass when you export.</p></details>
        <div className="col-span-full"><Err>{error}</Err></div>
        <div className="col-span-full flex flex-wrap items-center gap-x-5 gap-y-3">
          <button className="btn btn-go max-sm:w-full" disabled={busy}>Upload Game Film</button>
          <button value="later" className="cursor-pointer py-2 text-sm text-dim underline hover:text-chalk max-sm:w-full" disabled={busy}>I&apos;ll add film later</button></div>
      </div>
    </form>
  );
}

/** Height, grades, location and contacts. `team` is only passed when the player has a team of their own to name. */
export function RecruitingForm({ id, player, team, onDone }: { id: string; player?: Player; team?: string; onDone?: () => void }) {
  const router = useRouter();
  const { busy, error, go } = useSubmit();
  const [said, setSaid] = useState("");
  return (
    <form className="grid grid-cols-2 gap-4 sm:grid-cols-6" onChange={() => setSaid("")} onSubmit={(e) => {
      e.preventDefault();
      const b = Object.fromEntries(new FormData(e.currentTarget));
      go(async () => { setSaid(""); await api(`/api/players/${id}`, "PATCH", b); setSaid("Details saved."); if (onDone) onDone(); else router.refresh(); });
    }}>
      <RecruitingFields player={player} />
      {team != null && <Field label="Team name" name="team" maxLength={60} defaultValue={team} placeholder="Westside Wolves" className="col-span-2 sm:col-span-4" />}
      <ContactFields player={player} />
      <div className="col-span-full flex flex-wrap items-center gap-4"><button className="btn" disabled={busy}>{onDone ? "Save and Open Film Room" : "Save Details"}</button>
        <span className="text-sm text-dim" role="status">{said}</span><Err>{error}</Err></div>
    </form>
  );
}
