"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { MAX_WORDS, words } from "@/lib/email";
import { PARTS, type Match } from "@/lib/match";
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
          className="panel flex cursor-pointer items-baseline justify-between p-5 transition-colors hover:bg-raise aria-pressed:bg-accent"><span className="font-semibold">{s}</span><span className="num text-3xl leading-none">{matches.filter((m) => at(m.program.id) === s).length}</span></button>)}
      </div>
      <div className="strip mb-4" role="group" aria-label="Filter by division">
        {["", ...DIVISIONS].map((d) => <button key={d} className="chip relative isolate aria-pressed:bg-white/7" aria-pressed={division === d} onClick={() => setDivision(division === d ? "" : d)}>
          {division === d && <Slide group="division" className="rounded-full bg-accent" />}{d || "All divisions"}</button>)}
      </div>
      <ol className="grid gap-2">
        {!list.length && <li className="panel p-5 text-dim">{status ? `No programs marked ${status} here yet.` : "No programs here."}</li>}
        {shown.map((m) => {
          const p = m.program, o = saved.get(p.id);
          return (
            <li key={p.id} className="panel">
              <div className="grid items-center gap-x-8 gap-y-5 p-5 lg:grid-cols-[210px_minmax(0,1fr)_280px_150px]">
                <div><p className="stat text-4xl leading-none">{m.score}<span className="text-lg text-dim"> / 100</span></p>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/8" role="img" aria-label={`Match score ${m.score} of 100`}><span className="block h-full rounded-full bg-accent-hi" style={{ width: `${m.score}%` }} /></div></div>
                <div className="min-w-0"><div className="flex items-center gap-3"><h2 className="truncate text-xl font-semibold">{p.name}</h2><Pill status={at(p.id)} /></div>
                  <p className="mt-0.5 text-dim">{p.division}, {p.conference}, {p.state}</p><p className="mt-1 text-sm">{m.why.join(". ")}{m.why.length ? "." : ""}</p></div>
                <dl className="grid grid-cols-3 gap-4">{([["Level", m.level, PARTS.level], ["Region", m.region, PARTS.region], ["Academics", m.grades, PARTS.grades]] as const).map(([k, v, max]) => <div key={k}>
                  <dt className="text-sm text-dim">{k}</dt><dd className="stat mt-1 text-lg leading-none">{v}<span className="text-sm text-dim">/{max}</span><span className="mt-2 block h-1 overflow-hidden rounded-full bg-white/8"><span className="block h-full bg-white/60" style={{ width: `${(v / max) * 100}%` }} /></span></dd></div>)}</dl>
                <button className={`btn ${at(p.id) === "Matched" && open !== p.id ? "btn-go" : ""}`} disabled={busy} aria-expanded={open === p.id} onClick={() => { setFailed(p.id); go(async () => {
                  if (!o) put((await api<{ outreach: Outreach }>("/api/outreach", "POST", { player_id: playerId, program_id: p.id })).outreach);
                  setOpen(open === p.id ? null : p.id);
                }); }}>{open === p.id ? "Close" : at(p.id) === "Matched" ? "Draft Email" : "See Email"}</button>
                {failed === p.id && error && <div className="lg:col-span-4"><Err>{error}</Err></div>}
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
const Pill = ({ status }: { status: OutreachStatus }) => <span className={`shrink-0 rounded-full px-3 py-1 text-sm leading-none font-semibold ${PILL[status]}`}>{status}</span>;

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
          <textarea className="field h-64 py-2.5 leading-relaxed" value={body} onChange={(e) => setBody(e.target.value)} /></label>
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
