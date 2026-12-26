"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { MAX_WORDS, words } from "@/lib/email";
import type { Match } from "@/lib/match";
import { DIVISIONS } from "@/lib/programs";
import { OUTREACH, type Outreach, type OutreachStatus } from "@/lib/types";
import { Err, useSubmit } from "./forms";
import { Slide } from "./motion";

export function OutreachBoard({ playerId, matches, initial }: { playerId: string; matches: Match[]; initial: Outreach[] }) {
  const [saved, setSaved] = useState(() => new Map(initial.map((o) => [o.program_id, o])));
  const [division, setDivision] = useState("");
  const [status, setStatus] = useState<OutreachStatus | "">("");
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const { busy, error, go } = useSubmit();
  const [failed, setFailed] = useState(""); // the row the last error belongs to
  const at = (id: string): OutreachStatus => saved.get(id)?.status ?? "Matched";
  const put = (o: Outreach) => setSaved((m) => new Map(m).set(o.program_id, o));
  const list = matches.filter((m) => (!division || m.program.division === division) && (!status || at(m.program.id) === status));
  const shown = all ? list : list.slice(0, 15);

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Filter by status">
        {OUTREACH.map((s) => <button key={s} aria-pressed={status === s} onClick={() => setStatus(status === s ? "" : s)}
          className="panel flex cursor-pointer items-baseline justify-between px-4 py-3 transition-colors hover:bg-raise aria-pressed:bg-accent"><span className="font-semibold">{s}</span><span className="num text-xl leading-none">{matches.filter((m) => at(m.program.id) === s).length}</span></button>)}
      </div>
      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter by division">
        {["", ...DIVISIONS].map((d) => <button key={d} className="chip relative isolate aria-pressed:bg-white/7" aria-pressed={division === d} onClick={() => setDivision(division === d ? "" : d)}>
          {division === d && <Slide group="division" className="rounded-md bg-accent" />}{d || "All"}</button>)}
      </div>
      <ol className="grid gap-2">
        {!list.length && <li className="panel p-5 text-dim">{status ? `No programs marked ${status} here yet.` : "No programs here."}</li>}
        {shown.map((m) => {
          const p = m.program, o = saved.get(p.id);
          return (
            <li key={p.id} className="panel">
              <div className="grid items-center gap-x-8 gap-y-4 p-4 sm:p-5 md:grid-cols-[6.5rem_minmax(0,1fr)_9.5rem]">
                <div className="max-md:flex max-md:items-center max-md:gap-4"><p className="stat shrink-0 text-3xl leading-none">{m.score}<span className="text-sm font-medium text-dim"> / 100</span></p>
                  <div className="h-1.5 max-md:flex-1 md:mt-3 overflow-hidden rounded-full bg-white/8" role="img" aria-label={`Match score ${m.score} of 100`}><span className="block h-full rounded-full bg-accent-hi" style={{ width: `${m.score}%` }} /></div></div>
                <div className="min-w-0"><div className="flex items-start justify-between gap-3 md:items-center md:justify-start"><h2 className="text-lg leading-snug font-semibold break-words">{p.name}</h2><Pill status={at(p.id)} /></div>
                  <p className="mt-0.5 text-dim">{p.division}, {p.conference}, {p.state}</p>{!!m.why.length && <p className="mt-1.5 text-sm">{m.why.join(" · ")}</p>}</div>
                <button className={`btn ${at(p.id) === "Matched" && open !== p.id ? "btn-go" : ""}`} disabled={busy} aria-expanded={open === p.id} onClick={() => { setFailed(p.id); go(async () => {
                  if (!o) put((await api<{ outreach: Outreach }>("/api/outreach", "POST", { player_id: playerId, program_id: p.id })).outreach);
                  setOpen(open === p.id ? null : p.id);
                }); }}>{open === p.id ? "Close" : at(p.id) === "Matched" ? "Draft Email" : "See Email"}</button>
                {failed === p.id && error && <div className="md:col-span-3"><Err>{error}</Err></div>}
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

const PILL: Record<OutreachStatus, string> = { Matched: "bg-white/8 text-chalk", Sent: "bg-white text-ink", Viewed: "bg-accent/30 text-[#d6c6ff]", Replied: "bg-accent text-white" };
const Pill = ({ status }: { status: OutreachStatus }) => <span className={`shrink-0 rounded-md px-3 py-1 text-sm leading-none font-semibold ${PILL[status]}`}>{status}</span>;

function Editor({ o, email, sample, onSaved }: { o: Outreach; email: string; sample: boolean; onSaved: (o: Outreach) => void }) {
  const [subject, setSubject] = useState(o.subject);
  const [body, setBody] = useState(o.body);
  const [said, setSaid] = useState("");
  const [opened, setOpened] = useState(false);
  const dirty = subject !== o.subject || body !== o.body;
  const { busy, error, go } = useSubmit();
  const n = words(body), long = n > MAX_WORDS, local = /\/\/(localhost|127\.|192\.168\.|10\.)/.test(body);
  const save = async (b: object) => onSaved((await api<{ outreach: Outreach }>(`/api/outreach/${o.id}`, "PATCH", b)).outreach);
  return (
    <div className="grid gap-4 border-t border-line p-4 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div className="grid gap-3">
        {sample && <p className="text-sm"><span className="mr-2 font-semibold">Sample contact.</span><span className="text-dim">The coach name and {email} are made up. Swap in the real coach from the school&apos;s staff page before you send.</span></p>}
        <label><span className="label">Subject</span><input className="field" value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} /></label>
        <label><span className="label flex justify-between"><span>Email</span><span className={`tabular-nums ${long ? "text-bad" : ""}`}>{n} of {MAX_WORDS} words</span></span>
          <textarea rows={body.split("\n").reduce((all, line) => all + Math.max(1, Math.ceil(line.length / 40)), 1)} className="field field-sizing-content h-auto min-h-80 resize-y py-2.5 leading-relaxed" value={body} onChange={(e) => setBody(e.target.value)} /></label>
        {local && <p className="text-sm text-dim">The film link only opens on this computer or wifi until Tapd is online.</p>}
        <div className="flex flex-wrap items-center gap-2">
          <a className="btn btn-go" href={`mailto:${encodeURIComponent(email).replace("%40", "@")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, "\r\n"))}`} onClick={() => setOpened(true)}>Open in Gmail / Mail</a>
          <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(`${subject}\n\n${body}`); setSaid("Email copied."); setOpened(true); } catch { setSaid("Copying is blocked here. Select the text instead."); } }}>Copy Email</button>
          {dirty && <button className="btn" disabled={busy || long} onClick={() => go(async () => { await save({ subject, body }); setSaid("Changes saved."); })}>Save changes</button>}
          {opened && o.status === "Matched" && <button className="btn" disabled={busy} onClick={() => go(async () => { await save({ status: "Sent" }); setSaid("Marked as sent."); })}>I sent it</button>}
          <span className="text-sm text-dim" role="status">{said}</span><Err>{error}</Err></div>
      </div>
      <fieldset><legend className="label">Status</legend>
        <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-1">{OUTREACH.map((s) => <button key={s} type="button" className="chip h-11 lg:justify-start" aria-pressed={o.status === s} disabled={busy} onClick={() => go(() => save({ status: s }))}>{s}</button>)}</div>
        <p className="mt-3 text-sm text-dim">Mark it Sent once your email goes out. It changes to Viewed when the coach opens the film link.</p></fieldset>
    </div>
  );
}
