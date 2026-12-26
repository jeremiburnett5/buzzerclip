"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { checkRoster, cleanRow, parseRoster, type RosterRow } from "@/lib/roster";
import { Err, useSubmit } from "./forms";

type Choice = { id: string; name: string; jerseys: string[] };
const TABS = [["paste", "Smart Paste"], ["csv", "CSV / Hudl Export"], ["photo", "Scorebook Photo"]] as const;
type Tab = (typeof TABS)[number][0];
type Row = RosterRow & { key: number };
const BLANK: RosterRow = { jersey: "", name: "", position: "", height: "" };
const FIELDS = [["jersey", "Jersey number", "#", 2], ["name", "Name", "Name", 60], ["position", "Position", "Position", 30], ["height", "Height", "Height", 12]] as const;
const PLACES: Record<(typeof FIELDS)[number][0], string> = { jersey: "text-center", name: "col-span-2 sm:col-span-1", position: "col-start-2 sm:col-start-auto", height: "" };

/** Reads a text file saved by a browser, Excel or an older Windows program. */
async function readText(file: File) {
  const b = new Uint8Array(await file.arrayBuffer());
  if (b[0] === 0x50 && b[1] === 0x4b || /\.(xlsx?|numbers|pdf)$/i.test(file.name)) throw new Error("That's a spreadsheet or PDF file. Save it as CSV first, then choose the CSV.");
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder("utf-16le").decode(b);
  try { return new TextDecoder("utf-8", { fatal: true }).decode(b); } catch { return new TextDecoder("windows-1252").decode(b); }
}

/** Opens a panel for adding a whole roster. With one team it adds there; otherwise the coach picks a team or names a new one. */
export function RosterImport({ teams, fixed, reads, className = "" }: { teams: Choice[]; fixed?: boolean; reads: boolean; className?: string }) {
  const router = useRouter(), dialog = useRef<HTMLDialogElement>(null), next = useRef(0);
  const [tab, setTab] = useState<Tab>("paste"), [text, setText] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null), [skipped, setSkipped] = useState<string[]>([]);
  const [photo, setPhoto] = useState<{ url: string; file: File } | null>(null);
  const [team, setTeam] = useState(teams[0]?.id ?? ""), [name, setName] = useState(""), [season, setSeason] = useState("");
  const [done, setDone] = useState("");
  const { busy, error, go, setError } = useSubmit();
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  const key = (r: RosterRow): Row => ({ ...r, key: next.current++ });
  const show = (found: { rows: RosterRow[]; skipped: string[] }) => {
    if (!found.rows.length) throw new Error("No players found. Each one needs a name, and a jersey number, position or height helps.");
    setRows(found.rows.map(key)); setSkipped(found.skipped);
  };
  const change = (to: Tab) => { setTab(to); setRows(null); setSkipped([]); setError(""); };
  const edit = (k: number, field: keyof RosterRow, value: string) => setRows((r) => r!.map((x) => (x.key === k ? { ...x, [field]: value } : x)));
  const taken = teams.find((t) => t.id === team)?.jerseys ?? [];
  // Rows left completely empty are ignored.
  const used = (rows ?? []).filter((r) => FIELDS.some(([f]) => r[f].trim())), problems = checkRoster(used, taken);
  const wrong = new Map(used.map((r, i) => [r.key, problems[i]])), bad = problems.filter(Boolean).length;
  const onTeam = used.filter((r) => taken.includes(r.jersey)).length;

  const save = () => go(async () => {
    let to = team;
    if (!to) {
      if (!name.trim()) throw new Error("Give the new team a name.");
      to = (await api<{ id: string }>("/api/teams", "POST", { name, season })).id;
      setTeam(to);
    }
    const { added } = await api<{ added: number }>(`/api/teams/${to}/roster`, "POST", { players: used.map(({ jersey, name, position, height }) => ({ jersey, name, position, height })) });
    setRows(null); setText(""); setPhoto(null); setSkipped([]); dialog.current?.close();
    setDone(`${added} ${added === 1 ? "player" : "players"} added.`);
    if (fixed) router.refresh(); else router.push(`/teams/${to}`);
  });

  return (
    <>
      <span className={`inline-flex flex-wrap items-center gap-3 ${className}`}>
        <button type="button" className="btn btn-go" onClick={() => { setDone(""); setError(""); dialog.current?.showModal(); }}>Import Roster</button>
        <span role="status" className="text-sm text-dim">{done}</span></span>
      <dialog ref={dialog} aria-labelledby="import-title" className="m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-panel text-chalk backdrop:bg-black/75 sm:m-auto sm:h-auto sm:max-h-[90dvh] sm:max-w-3xl sm:rounded-lg sm:border sm:border-white/10">
        <div className="grid grid-cols-1 gap-5 p-5 sm:p-8">
          <div className="flex items-center justify-between gap-4"><h2 id="import-title" className="font-display text-4xl leading-none font-bold">Import Roster</h2>
            <button type="button" className="btn btn-sm" onClick={() => dialog.current?.close()}>Close</button></div>

          {!fixed && <div className="grid gap-4 sm:grid-cols-2">
            <label className={team ? "sm:col-span-2" : ""}><span className="label">Team</span><select className="field" value={team} onChange={(e) => setTeam(e.target.value)}>
              {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}<option value="">New team</option></select></label>
            {!team && <><label><span className="label">New team name</span><input className="field" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Westside Wolves" /></label>
              <label><span className="label">Season</span><input className="field" maxLength={40} value={season} onChange={(e) => setSeason(e.target.value)} placeholder="2026-27 JV" /></label></>}
          </div>}

          <div role="group" aria-label="How to import" className="grid grid-cols-3 gap-1 rounded-lg border border-white/10 bg-ink p-1">
            {TABS.map(([id, label]) => <button key={id} type="button" aria-pressed={tab === id} disabled={busy} onClick={() => change(id)}
              className="min-h-11 cursor-pointer rounded-md px-1 text-xs leading-tight font-semibold text-chalk/75 transition-colors hover:text-chalk aria-pressed:bg-accent aria-pressed:text-white sm:text-base">{label}</button>)}
          </div>

          {!rows && tab === "paste" && <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); go(async () => show(parseRoster(text))); }}>
            <label><span className="label">Paste a roster from MaxPreps, Notes or an email</span>
              <textarea className="field h-56 py-3 font-mono text-sm leading-relaxed" value={text} onChange={(e) => setText(e.target.value)} placeholder={`#4 Marcus Hill PG 6'2"\n12 Jordan Brooks - SG - 6'4"`} /></label>
            <button className="btn btn-go justify-self-start" disabled={!text.trim()}>Preview Roster</button></form>}

          {!rows && tab === "csv" && <label className="grid cursor-pointer place-items-center gap-1 rounded-lg border-2 border-dashed border-white/20 px-5 py-14 text-center transition-colors focus-within:border-accent-hi hover:border-white/40">
            <span className="text-lg font-semibold">Choose a CSV file</span><span className="text-dim">Name, number, position and height columns are matched for you.</span>
            <input type="file" accept=".csv,.txt,.tsv,text/csv" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) go(async () => show(parseRoster(await readText(f)))); }} /></label>}

          {tab === "photo" && (photo
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={photo.url} alt="The roster photo you chose" className="max-h-80 w-full rounded-lg border border-white/10 bg-ink object-contain" />
            : <label className="grid cursor-pointer place-items-center gap-1 rounded-lg border-2 border-dashed border-white/20 px-5 py-14 text-center transition-colors focus-within:border-accent-hi hover:border-white/40">
              <span className="text-lg font-semibold">Take or choose a photo</span><span className="max-w-md text-dim">{reads ? "A printed roster or scorebook page, flat and well lit. It's sent to our AI provider to be read and isn't kept here." : "A printed roster or scorebook page. It stays on this device."}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) { setError(""); setPhoto({ url: URL.createObjectURL(f), file: f }); } }} /></label>)}
          {tab === "photo" && photo && !rows && <div className="grid gap-4">
            {!reads && <p>Reading photos automatically isn&apos;t turned on here yet. Type the players in while you look at the photo, or paste the roster instead.</p>}
            <div className="flex flex-wrap gap-3">
              {reads && <button type="button" className="btn btn-go" disabled={busy} onClick={() => go(async () => {
                const r = await fetch("/api/roster-photo", { method: "POST", body: photo.file }), j = await r.json().catch(() => ({}));
                if (!r.ok) throw new Error(j.error ?? "The photo couldn't be read. Try again.");
                show({ rows: (j.players as RosterRow[]).map(cleanRow).filter((x) => x.name || x.jersey), skipped: [] });
              })}>{busy ? "Reading photo" : "Read Photo"}</button>}
              <button type="button" className={`btn ${reads ? "" : "btn-go"}`} disabled={busy} onClick={() => setRows(Array.from({ length: 5 }, () => key(BLANK)))}>Type Players In</button>
              {!reads && <button type="button" className="btn" onClick={() => change("paste")}>Paste Instead</button>}
              <button type="button" className="btn" disabled={busy} onClick={() => setPhoto(null)}>Change Photo</button></div></div>}

          {rows && <div className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-lg font-semibold">{used.length} {used.length === 1 ? "player" : "players"}{bad ? `, ${bad} to fix` : ""}</p>
              <button type="button" className="btn btn-sm" disabled={busy} onClick={() => { setRows(null); setSkipped([]); setError(""); }}>Start Over</button></div>
            <ul className="grid gap-4 sm:gap-2">{rows.map((r) => <li key={r.key} className="grid grid-cols-[3.5rem_minmax(0,1fr)_minmax(0,1fr)_2.75rem] gap-2 sm:grid-cols-[4rem_minmax(0,1fr)_8rem_6rem_2.75rem]">
              {FIELDS.map(([f, label, hint, max]) => <input key={f} aria-label={label} placeholder={hint} maxLength={max} value={r[f]} onChange={(e) => edit(r.key, f, e.target.value)} aria-invalid={!!wrong.get(r.key)}
                inputMode={f === "jersey" ? "numeric" : undefined} className={`field px-2.5 ${PLACES[f]}`} />)}
              <button type="button" aria-label={`Remove ${r.name || "this row"}`} className="btn col-start-4 row-start-1 px-0 sm:col-start-auto sm:row-start-auto" onClick={() => setRows(rows.filter((x) => x.key !== r.key))}>
                <svg viewBox="0 0 16 16" aria-hidden className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m4 4 8 8m0-8-8 8" /></svg></button>
              {wrong.get(r.key) && <p className="col-span-full text-sm text-bad">{wrong.get(r.key)}</p>}</li>)}</ul>
            <div className="flex flex-wrap gap-3"><button type="button" className="btn btn-sm" onClick={() => setRows([...rows, key(BLANK)])}>Add a Row</button>
              {!!onTeam && <button type="button" className="btn btn-sm" onClick={() => setRows(rows.filter((r) => !taken.includes(r.jersey)))}>Remove {onTeam} Already on Roster</button>}</div>
            {!!skipped.length && <details className="text-sm text-dim"><summary className="cursor-pointer underline">Skipped {skipped.length} {skipped.length === 1 ? "line" : "lines"} that didn&apos;t look like a player</summary>
              <ul className="mt-2 grid gap-1">{skipped.slice(0, 20).map((s, i) => <li key={i} className="break-words">{s}</li>)}</ul></details>}
            <button type="button" className="btn btn-go btn-lg justify-self-stretch sm:justify-self-start" disabled={busy || !used.length || !!bad} onClick={save}>{busy ? "Adding" : `Add ${used.length} ${used.length === 1 ? "Player" : "Players"}`}</button>
          </div>}
          <Err>{error}</Err>
        </div>
      </dialog>
    </>
  );
}
