"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { STATES } from "@/lib/programs";
import { Avatar } from "./avatar";
import { api } from "@/lib/client";
import { POSITIONS, type Player } from "@/lib/types";

export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const go = async (work: () => Promise<void>) => {
    setBusy(true); setError("");
    try { await work(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return { busy, error, go, setError };
}

export const Err = ({ children }: { children: string }) =>
  children ? <p role="alert" className="text-sm text-bad">{children}</p> : null;

export function Field({ label, className = "", ...p }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className={className}><span className="label">{label}</span><input className="field" {...p} /></label>;
}

export function TeamForm() {
  const router = useRouter();
  const { busy, error, go } = useSubmit();
  return (
    <form className="panel grid gap-4 p-5" onSubmit={(e) => {
      e.preventDefault();
      const b = Object.fromEntries(new FormData(e.currentTarget));
      go(async () => { const { id } = await api<{ id: string }>("/api/teams", "POST", b); router.push(`/teams/${id}`); });
    }}>
      <h2 className="h2">New team</h2>
      <Field label="Team name" name="name" required maxLength={60} placeholder="Westside Wolves" />
      <Field label="Season" name="season" maxLength={40} placeholder="2026-27 Varsity" />
      <details className="text-sm"><summary className="cursor-pointer py-1 text-dim underline hover:text-chalk">Not a basketball team?</summary>
        <label className="mt-3 block"><span className="label">Sport</span>
          <select name="sport" defaultValue="Basketball" className="field">
            {["Basketball", "Football", "Soccer", "Volleyball", "Lacrosse", "Hockey", "Baseball", "Softball"].map((s) => <option key={s}>{s}</option>)}
          </select></label></details>
      <Err>{error}</Err>
      <button className="btn btn-go" disabled={busy}>Create team</button>
    </form>
  );
}

/** Everything a recruiting page and the college matcher use. */
export function PlayerFields({ player, hoops = true, strict }: { player?: Player; hoops?: boolean; strict?: boolean }) {
  const old = player?.position && !(POSITIONS as readonly string[]).includes(player.position) ? [player.position] : [];
  return <>
    <Field label="Name" name="name" required maxLength={60} defaultValue={player?.name} className="col-span-2 sm:col-span-4" />
    <Field label="Jersey #" name="jersey" required inputMode="numeric" maxLength={2} defaultValue={player?.jersey} />
    {hoops ? <label><span className="label">Position</span><select name="position" required={strict} className="field" defaultValue={player?.position ?? ""}>
      <option value="" />{[...old, ...POSITIONS].map((p) => <option key={p}>{p}</option>)}</select></label>
      : <Field label="Position" name="position" maxLength={30} defaultValue={player?.position} />}
    <Field label="Grad year" name="grad_year" required={strict} inputMode="numeric" maxLength={4} placeholder="2027" defaultValue={player?.grad_year ?? ""} className="sm:col-span-2" />
    <Field label="Height" name="height" required={strict} maxLength={12} placeholder={`6'2"`} defaultValue={player?.height} className="sm:col-span-2" />
    <Field label="GPA" name="gpa" inputMode="decimal" maxLength={4} placeholder="3.80" defaultValue={player?.gpa ?? ""} className="sm:col-span-2" />
    <Field label="City" name="city" maxLength={60} defaultValue={player?.city} className="sm:col-span-2" />
    <label className="sm:col-span-2"><span className="label">State</span><select name="state" required={strict} className="field" defaultValue={player?.state ?? ""}>
      <option value="" />{STATES.map((s) => <option key={s}>{s}</option>)}</select></label>
    {hoops && <label className="col-span-2"><span className="label">Recruiting for</span><select name="squad" className="field" defaultValue={player?.squad ?? "men"}>
      <option value="men">Men&apos;s basketball</option><option value="women">Women&apos;s basketball</option></select></label>}
  </>;
}

/** Optional. Everything here is shown to anyone with the recruiting page link. */
export function ContactFields({ player, open }: { player?: Player; open?: boolean }) {
  const f = (label: string, name: keyof Player, p: React.InputHTMLAttributes<HTMLInputElement> = {}) => <Field label={label} name={name} maxLength={120} defaultValue={player?.[name] ?? ""} {...p} />;
  return (
    <details open={open} className="col-span-full border-t border-line pt-4">
      <summary className="cursor-pointer font-semibold hover:text-accent-hi">Contact and references for college coaches</summary>
      <p className="mt-2 mb-4 max-w-prose text-sm text-dim">Shown to anyone with the recruiting page link. If the player is under 18, use a parent&apos;s email and phone. Ask each coach before you list them.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {f("Email", "email", { type: "email" })}{f("Phone", "phone", { type: "tel", maxLength: 30 })}
        {f("Instagram", "instagram", { placeholder: "@handle" })}{f("TikTok", "tiktok", { placeholder: "@handle" })}
        {f("High school coach", "hs_coach", { maxLength: 60 })}{f("Their email or phone", "hs_coach_contact")}
        {f("AAU coach", "aau_coach", { maxLength: 60 })}{f("Their email or phone", "aau_coach_contact")}
      </div>
    </details>
  );
}

/** A label that opens the photo picker and saves the choice. */
function PhotoPicker({ id, className, busy, go, children }: { id: string; className: string; children: React.ReactNode } & Pick<ReturnType<typeof useSubmit>, "busy" | "go">) {
  const router = useRouter();
  return (
      <label className={`${className} ${busy ? "opacity-60" : ""}`}>{busy ? "Saving" : children}
        <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => {
          const file = e.target.files?.[0]; e.target.value = "";
          if (file) go(async () => {
            const r = await fetch(`/api/players/${id}/photo`, { method: "PUT", body: file });
            if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? "The photo didn't save. Try again.");
            router.refresh();
          });
        }} /></label>
  );
}

/** The empty headshot spot on the preview of a recruiting page. The link sent to coaches leaves it out. */
export function PhotoSlot({ id, className }: { id: string; className: string }) {
  const { busy, error, go } = useSubmit();
  return <div className="grid max-w-60 gap-2"><PhotoPicker id={id} busy={busy} go={go} className={`relative grid cursor-pointer place-content-center border-2 border-dashed border-white/25 p-3 text-center font-semibold transition-colors focus-within:border-white/60 hover:border-white/50 hover:bg-white/5 ${className}`}>
    <span>Add a photo<span className="mt-1 block text-sm font-normal text-dim">Only shows in preview</span></span></PhotoPicker><Err>{error}</Err></div>;
}

export function PhotoField({ player }: { player: Player }) {
  const router = useRouter();
  const { busy, error, go } = useSubmit();
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Avatar player={player} className="size-20 rounded-lg text-4xl" />
      <PhotoPicker id={player.id} busy={busy} go={go} className="btn btn-sm focus-within:border-white/60">{player.photo ? "Change photo" : "Add a photo"}</PhotoPicker>
      {!!player.photo && <button type="button" className="btn btn-sm" disabled={busy} onClick={() => go(async () => { await api(`/api/players/${player.id}/photo`, "DELETE"); router.refresh(); })}>Remove</button>}
      <Err>{error}</Err>
    </div>
  );
}

export function PlayerForm({ teamId, player, hoops, onDone }: { teamId?: string; player?: Player; hoops?: boolean; onDone?: () => void }) {
  const router = useRouter();
  const { busy, error, go } = useSubmit();
  return (
    <form className="grid grid-cols-2 gap-4 sm:grid-cols-6" onSubmit={(e) => {
      e.preventDefault();
      const f = e.currentTarget, b = Object.fromEntries(new FormData(f));
      go(async () => {
        if (player) await api(`/api/players/${player.id}`, "PATCH", b);
        else { await api(`/api/teams/${teamId}/players`, "POST", b); f.reset(); (f.elements.namedItem("name") as HTMLInputElement).focus(); }
        router.refresh(); onDone?.();
      });
    }}>
      <PlayerFields player={player} hoops={hoops} />
      {player && <ContactFields player={player} />}
      {player && <label className="col-span-full"><span className="label">Bio for the recruiting page</span>
        <textarea name="bio" maxLength={600} defaultValue={player.bio} className="field h-24 py-2" /></label>}
      <div className="col-span-full flex flex-wrap items-center gap-4">
        <button className="btn btn-go" disabled={busy}>{player ? "Save player" : "Add player"}</button><Err>{error}</Err>
      </div>
    </form>
  );
}

/** With a player, the film room opens ready to tag and cut for them. */
export function GameForm({ teamId, ytdlp, player }: { teamId: string; ytdlp: boolean; player?: string }) {
  const router = useRouter();
  const { busy, error, go } = useSubmit();
  const [mode, setMode] = useState<"upload" | "url" | "live">("upload");
  const [sent, setSent] = useState(0);
  const modes = { upload: "Upload video", url: "Paste a link", live: "Record live" };
  return (
    <form className="panel grid gap-4 p-5" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget), file = f.get("file") as File | null;
      go(async () => {
        if (mode === "upload" && !file?.size) throw new Error("Choose a video file first.");
        const { id } = await api<{ id: string }>("/api/games", "POST",
          { team_id: teamId, source: mode, title: f.get("title"), game_date: f.get("game_date"), url: f.get("url") });
        if (mode === "upload") await new Promise<void>((ok, no) => {
          const x = new XMLHttpRequest();
          x.open("PUT", `/api/games/${id}/file`);
          x.upload.onprogress = (p) => setSent(p.loaded / p.total);
          x.onload = () => x.status < 300 ? ok() : no(new Error("The upload failed. Try again."));
          x.onerror = () => no(new Error("The upload was interrupted."));
          x.send(file);
        });
        router.push(`/${mode === "live" ? "live" : "games"}/${id}${player ? `?player=${player}` : ""}`);
      });
    }}>
      <h2 className="h2">Add a game</h2>
      <div className="grid grid-cols-3 gap-1 rounded-md bg-ink p-1" role="radiogroup" aria-label="How to add the game">
        {(Object.keys(modes) as (keyof typeof modes)[]).map((m) => (
          <button key={m} type="button" role="radio" aria-checked={mode === m} disabled={busy} onClick={() => setMode(m)}
            className={`min-h-11 cursor-pointer rounded px-2 text-sm font-semibold ${mode === m ? "bg-raise text-chalk" : "text-dim hover:text-chalk"}`}>{modes[m]}</button>
        ))}
      </div>
      <Field label="Game" name="title" required maxLength={80} placeholder="vs. Central High" />
      <Field label="Date" name="game_date" type="date" />
      {mode === "upload" && <label><span className="label">Video file</span>
        <input type="file" name="file" accept="video/*,.mkv,.mts,.m2ts" className="field h-auto py-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-raise file:px-3 file:py-1.5 file:font-semibold file:text-chalk" /></label>}
      {mode === "url" && <div><Field label={ytdlp ? "Video or YouTube link" : "Video link"} name="url" required placeholder="https://" />
        {!ytdlp && <p className="mt-2 text-sm text-dim">Use a direct link to a video file. YouTube links aren&apos;t available here yet.</p>}</div>}
      {mode === "live" && <p className="text-sm text-dim">Opens the camera on this device with one-tap play buttons.</p>}
      {busy && mode === "upload" && <div className="h-2 overflow-hidden rounded bg-ink" role="progressbar" aria-valuenow={Math.round(sent * 100)} aria-label="Upload">
        <div className="h-full bg-accent" style={{ width: `${sent * 100}%` }} /></div>}
      <Err>{error}</Err>
      <button className="btn btn-go" disabled={busy}>
        {busy ? (mode === "upload" ? `Uploading ${Math.round(sent * 100)}%` : "Starting") : mode === "live" ? "Open camera" : "Add game"}</button>
    </form>
  );
}

/** Two clicks instead of a browser dialog. */
export function DeleteButton({ url, what, to }: { url: string; what: string; to?: string }) {
  const router = useRouter();
  const [sure, setSure] = useState(false);
  const { busy, error, go } = useSubmit();
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" disabled={busy} className={`btn btn-sm ${sure ? "border-bad text-bad" : ""}`} onBlur={() => setSure(false)}
        onClick={() => sure ? go(async () => { await api(url, "DELETE"); if (to) router.push(to); router.refresh(); }) : setSure(true)}>
        {sure ? `Delete ${what} for good` : "Delete"}</button>
      <Err>{error}</Err>
    </span>
  );
}
