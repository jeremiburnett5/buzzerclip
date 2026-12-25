"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { MAX_WORDS, words } from "@/lib/email";
import { PARTS, type Match } from "@/lib/match";
import { DIVISIONS } from "@/lib/programs";
import { OUTREACH, type Outreach, type OutreachStatus } from "@/lib/types";
import { Err, useSubmit } from "./forms";

export function OutreachBoard({ playerId, matches, initial }: { playerId: string; matches: Match[]; initial: Outreach[] }) {
  const [saved, setSaved] = useState(() => new Map(initial.map((o) => [o.program_id, o])));
  const [division, setDivision] = useState("");
  const [status, setStatus] = useState<OutreachStatus | "">("");
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const { busy, error, go } = useSubmit();
  const put = (o: Outreach) => setSaved((m) => new Map(m).set(o.program_id, o));
  const list = matches.filter((m) => (!division || m.program.division === division) && (!status || saved.get(m.program.id)?.status === status));
  const shown = all ? list : list.slice(0, 15);

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Filter by status">
        {OUTREACH.map((s) => <button key={s} aria-pressed={status === s} onClick={() => setStatus(status === s ? "" : s)}
          className="panel flex cursor-pointer items-baseline justify-between p-4 hover:border-dim aria-pressed:border-accent-hi"><span className="font-semibold">{s}</span><span className="num text-3xl leading-none">{[...saved.values()].filter((o) => o.status === s).length}</span></button>)}
      </div>
      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter by division">
        <button className="chip" aria-pressed={!division} onClick={() => setDivision("")}>All divisions</button>
        {DIVISIONS.map((d) => <button key={d} className="chip" aria-pressed={division === d} onClick={() => setDivision(division === d ? "" : d)}>{d}</button>)}
      </div>
      <Err>{error}</Err>
      <ol className="grid gap-2">
        {!list.length && <li className="panel p-5 text-dim">{status ? `No programs marked ${status} here yet.` : "No programs here."}</li>}
        {shown.map((m) => {
          const p = m.program, o = saved.get(p.id);
          return (
            <li key={p.id} className="panel">
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-5 gap-y-4 p-4 md:grid-cols-[auto_minmax(0,1fr)_260px_140px]">
                <span className="num w-12 text-5xl leading-none text-accent-hi" aria-label={`Match score ${m.score} of 100`}>{m.score}</span>
                <div className="min-w-0"><h2 className="truncate text-lg font-semibold">{p.name}</h2>
                  <p className="text-sm text-dim">{p.division}, {p.conference}, {p.state}</p><p className="mt-1 text-sm">{m.why.join(". ")}{m.why.length ? "." : ""}</p></div>
                <dl className="col-span-2 grid grid-cols-3 gap-3 md:col-span-1">{([["Level", m.level, PARTS.level], ["Region", m.region, PARTS.region], ["Grades", m.grades, PARTS.grades]] as const).map(([k, v, max]) => <div key={k}>
                  <dt className="flex justify-between text-xs text-dim"><span>{k}</span><span className="tabular-nums">{v}/{max}</span></dt><dd className="mt-1.5 h-1 bg-line"><span className="block h-full bg-accent-hi" style={{ width: `${(v / max) * 100}%` }} /></dd></div>)}</dl>
                <button className={`btn btn-sm col-span-2 md:col-span-1 ${o ? "" : "btn-go"}`} disabled={busy} aria-expanded={open === p.id} onClick={() => go(async () => {
                  if (!o) put((await api<{ outreach: Outreach }>("/api/outreach", "POST", { player_id: playerId, program_id: p.id })).outreach);
                  setOpen(open === p.id ? null : p.id);
                })}>{o ? `${o.status}: open` : "Write email"}</button>
              </div>
              {o && open === p.id && <Editor o={o} email={p.coach_email} sample={!!p.is_sample} onSaved={put} />}
            </li>
          );
        })}
      </ol>
      {list.length > shown.length && <button className="btn mt-4" onClick={() => setAll(true)}>Show all {list.length}</button>}
      <p className="mt-6 max-w-prose text-sm text-dim">Schools are real, but this is a starter list. Check each school&apos;s division, conference and staff page before you write to anyone.</p>
    </>
  );
}

function Editor({ o, email, sample, onSaved }: { o: Outreach; email: string; sample: boolean; onSaved: (o: Outreach) => void }) {
  const [subject, setSubject] = useState(o.subject);
  const [body, setBody] = useState(o.body);
  const [said, setSaid] = useState("");
  const { busy, error, go } = useSubmit();
  const n = words(body), long = n > MAX_WORDS, local = /\/\/(localhost|127\.|192\.168\.|10\.)/.test(body);
  const save = async (b: object) => onSaved((await api<{ outreach: Outreach }>(`/api/outreach/${o.id}`, "PATCH", b)).outreach);
  return (
    <div className="grid gap-4 border-t border-line p-4 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div className="grid gap-3">
        {sample && <p className="text-sm"><span className="mr-2 rounded bg-line px-1.5 py-0.5 font-semibold">Sample contact</span><span className="text-dim">The coach name and {email} are made up. Put in the real coach from the school&apos;s staff page.</span></p>}
        <label><span className="label">Subject</span><input className="field" value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} /></label>
        <label><span className="label flex justify-between"><span>Email</span><span className={`tabular-nums ${long ? "text-bad" : ""}`}>{n} of {MAX_WORDS} words</span></span>
          <textarea className="field h-64 py-2.5 leading-relaxed" value={body} onChange={(e) => setBody(e.target.value)} /></label>
        {local && <p className="text-sm text-dim">The film link only opens on this computer or wifi until Tapd is online.</p>}
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn btn-sm btn-go" disabled={busy || long} onClick={() => go(async () => { await save({ subject, body }); setSaid("Saved."); })}>Save</button>
          <button className="btn btn-sm" disabled={busy} onClick={() => go(async () => { try { await navigator.clipboard.writeText(`${subject}\n\n${body}`); setSaid("Copied."); } catch { setSaid("Copying is blocked here. Select the text instead."); } })}>Copy</button>
          <a className="btn btn-sm" href={`mailto:${sample ? "" : email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}>Open in email app</a>
          <span className="text-sm text-dim" role="status">{said}</span><Err>{error}</Err></div>
      </div>
      <fieldset><legend className="label">Status</legend>
        <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-1">{OUTREACH.map((s) => <button key={s} type="button" className="chip h-11 lg:justify-start" aria-pressed={o.status === s} disabled={busy} onClick={() => go(() => save({ status: s }))}>{s}</button>)}</div>
        <p className="mt-3 text-sm text-dim">Tapd doesn&apos;t send email. Mark it Sent after you do, and it changes to Viewed when the film link is opened.</p></fieldset>
    </div>
  );
}
