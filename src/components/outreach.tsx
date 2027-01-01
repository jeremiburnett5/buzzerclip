"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { coachesOf, contactOf } from "@/lib/contact";
import { FOLLOW_UP, MAX_WORDS, words } from "@/lib/email";
import type { Match } from "@/lib/match";
import { DIVISIONS, finds } from "@/lib/programs";
import { OUTREACH, type Outreach, type OutreachStatus, type Program } from "@/lib/types";
import { useAccount, useGate } from "./account-ui";
import { Err, useSubmit } from "./forms";
import { Slide } from "./motion";

const PAGE = 15;

/** `ok` is false until the college list is approved, by a parent too for anyone under 18. */
export function OutreachBoard({ playerId, matches, initial, ok }: { playerId: string; ok: boolean; matches: Match[]; initial: Outreach[] }) {
  const [saved, setSaved] = useState(() => new Map(initial.map((o) => [o.program_id, o])));
  const [division, setDivision] = useState("");
  const [status, setStatus] = useState<OutreachStatus | "">("");
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [emailOnly, setEmailOnly] = useState(false);
  const [many, setMany] = useState(PAGE);
  const { busy, error, go } = useSubmit(), gate = useGate(), { user, demo, upgrade } = useAccount();
  const emails = matches.filter((m) => m.program.locked).length;
  const [failed, setFailed] = useState(""); // the row the last error belongs to
  const at = (id: string): OutreachStatus => saved.get(id)?.status ?? "Matched";
  const put = (o: Outreach) => setSaved((m) => new Map(m).set(o.program_id, o));
  const list = matches.filter((m) => (!division || m.program.division === division) && (!status || at(m.program.id) === status) && (!emailOnly || m.program.locked || contactOf(m.program)?.email) && finds(q, m.program));
  const shown = list.slice(0, many);
  const filtered = !!(q.trim() || division || status || emailOnly);

  return (
    <>
      {!demo && !user?.unlimited && <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-lg border border-accent-hi/40 bg-accent/10 p-4 sm:px-5">
        <p className="min-w-0 flex-1 basis-72">{emails ? <><b className="font-semibold">{emails} of these programs</b> have a coach email we checked on the school&apos;s own site. Your matches are free to browse.</> : "Your matches are free to browse. A plan adds the coach emails and drafts."}</p>
        <button type="button" className="btn btn-go max-sm:w-full" onClick={() => upgrade(user?.plan === "first_game" ? "The First-Game Pass doesn't include coach emails. All-Season does." : `${user?.role === "coach" ? "Every team plan" : "All-Season"} includes verified coach emails and a short draft for each program.`)}>Unlock {emails ? "Verified Coach Emails" : "Coach Outreach"}</button></div>}
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Filter by status">
        {OUTREACH.map((s) => <button key={s} aria-pressed={status === s} onClick={() => { setStatus(status === s ? "" : s); setMany(PAGE); }}
          className="panel flex cursor-pointer items-baseline justify-between px-4 py-3 transition-colors hover:bg-raise aria-pressed:bg-accent aria-pressed:text-[#0a0a0a]"><span className="font-semibold">{s}</span><span className="num text-xl leading-none">{matches.filter((m) => at(m.program.id) === s).length}</span></button>)}
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-3">
      <input type="search" className="field w-full lg:w-80" aria-label="Search schools" placeholder="School, conference or state" value={q} onChange={(e) => { setQ(e.target.value); setMany(PAGE); }} />
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by division">
        {["", ...DIVISIONS].map((d) => <button key={d} className="chip relative isolate h-11 aria-pressed:bg-white/7" aria-pressed={division === d} onClick={() => { setDivision(division === d ? "" : d); setMany(PAGE); }}>
          {division === d && <Slide group="division" className="rounded-md bg-accent" />}{d || "All"}</button>)}
      </div>
      <button type="button" role="switch" aria-checked={emailOnly} className="flex h-11 cursor-pointer items-center gap-2.5 text-sm font-semibold" onClick={() => { setEmailOnly(!emailOnly); setMany(PAGE); }}>
        <span className={`flex h-6 w-10 items-center rounded-full p-0.5 transition-colors ${emailOnly ? "bg-accent" : "bg-white/15"}`}><span className={`size-5 rounded-full bg-white transition-transform ${emailOnly ? "translate-x-4" : ""}`} /></span>Verified Email Only</button>
      </div>
      <p className="mb-3 text-sm text-dim" role="status">{list.length.toLocaleString("en-US")} {list.length === 1 ? "program" : "programs"}{filtered && <> of {matches.length.toLocaleString("en-US")} <button type="button" className="ml-2 cursor-pointer text-chalk underline" onClick={() => { setQ(""); setDivision(""); setStatus(""); setEmailOnly(false); setMany(PAGE); }}>Clear filters</button></>}</p>
      <ol className="grid gap-2">
        {!list.length && <li className="panel p-5 text-dim">{q.trim() ? `No programs match “${q.trim()}” with these filters.` : status ? `No programs marked ${status} here yet.` : "No programs match these filters."}</li>}
        {shown.map((m) => {
          const p = m.program, o = saved.get(p.id);
          return (
            <li key={p.id} className="panel">
              <div className="grid items-center gap-x-8 gap-y-4 p-4 sm:p-5 md:grid-cols-[6.5rem_minmax(0,1fr)_12rem]">
                <div className="max-md:flex max-md:items-center max-md:gap-4"><p className="stat shrink-0 text-3xl leading-none">{m.score}<span className="text-sm font-medium text-dim"> / 100</span></p>
                  <div className="h-1.5 max-md:flex-1 md:mt-3 overflow-hidden rounded-full bg-white/8" role="img" aria-label={`Match score ${m.score} of 100`}><span className="block h-full rounded-full bg-accent-hi" style={{ width: `${m.score}%` }} /></div></div>
                <div className="min-w-0"><div className="flex items-start justify-between gap-3 md:items-center md:justify-start"><h2 className="text-lg leading-snug font-semibold break-words">{p.name}</h2><Pill status={at(p.id)} ready={!!o?.approved_at} /></div>
                  <p className="mt-0.5 text-dim">{p.division}, {p.conference}, {p.state}</p>{!!m.why.length && <p className="mt-1.5 text-sm">{m.why.join(" · ")}</p>}
                  <div className="mt-2.5"><Staff p={p} /></div></div>
                <div className="flex flex-wrap gap-2 md:flex-col"><button className={`btn max-md:flex-1 ${at(p.id) === "Matched" && open !== p.id ? "btn-go" : ""}`} disabled={busy} aria-expanded={open === p.id} onClick={() => { setFailed(p.id); go(() => gate(async () => {
                  if (!o) put((await api<{ outreach: Outreach }>("/api/outreach", "POST", { player_id: playerId, program_id: p.id })).outreach);
                  setOpen(open === p.id ? null : p.id);
                })); }}>{open === p.id ? "Close" : at(p.id) === "Matched" ? "Draft Email" : "See Email"}</button>
                  {p.questionnaire_url && <a className="btn max-md:flex-1" href={p.questionnaire_url} target="_blank" rel="noreferrer">Fill Questionnaire ↗</a>}</div>
                {failed === p.id && error && <div className="md:col-span-3"><Err>{error}</Err></div>}
              </div>
              {o && open === p.id && <Editor o={o} p={p} fit={m.fit} ok={ok} onSaved={put} />}
            </li>
          );
        })}
      </ol>
      {list.length > shown.length && <button className="btn mt-4" onClick={() => setMany(many + 30)}>Show {Math.min(30, list.length - shown.length)} more</button>}
      <p className="mt-6 max-w-prose text-sm text-dim">Coach names and emails come only from each school&apos;s own athletics site, on the date shown. Staffs change, so check the page before you write.</p>
    </>
  );
}

const PILL: Record<OutreachStatus, string> = { Matched: "bg-white/8 text-chalk", Sent: "bg-white text-ink", Viewed: "bg-accent/25 text-accent-hi", Replied: "bg-accent text-[#0a0a0a]" };
const Pill = ({ status, ready }: { status: OutreachStatus; ready?: boolean }) => <span className={`shrink-0 rounded-md px-3 py-1 text-sm leading-none font-semibold ${PILL[status]}`}>{status === "Matched" && ready ? "Approved" : status}</span>;

const day = (utc: string) => new Date(`${utc.replace(" ", "T")}Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** Who to write to, as the school publishes it, or where to look when it publishes no address. */
function Staff({ p, full = false }: { p: Program; full?: boolean }) {
  const to = contactOf(p), page = p.source_url ?? p.staff_url ?? p.athletics_url;
  const people = full ? coachesOf(p) : to ? [to] : [];
  return (
    <div className="grid gap-1 text-sm">
      {people.map((c) => <p key={c.name} className="break-words"><b className="font-semibold">{c.name}</b><span className="text-dim"> · {c.title}</span>{c.email && <> · <a className="inline-block max-w-full break-words underline-offset-2 hover:underline" href={`mailto:${c.email}`}>{c.email}</a></>}</p>)}
      <p className="flex flex-wrap items-center gap-x-3 text-dim">
        {p.locked && <span className="font-medium text-chalk">Coach email on file</span>}
        {p.last_verified_at && <span>Verified {day(p.last_verified_at)}</span>}
        {page && (full || (!to?.email && !p.locked)) && <a className="text-chalk underline underline-offset-2" href={page} target="_blank" rel="noreferrer">Open Staff Directory ↗</a>}</p>
    </div>
  );
}

function Editor({ o, p, fit, ok, onSaved }: { o: Outreach; p: Program; fit: string; ok: boolean; onSaved: (o: Outreach) => void }) {
  const [subject, setSubject] = useState(o.subject);
  const [body, setBody] = useState(o.body);
  const [said, setSaid] = useState("");
  const [opened, setOpened] = useState(false);
  const dirty = subject !== o.subject || body !== o.body;
  const { busy, error, go } = useSubmit();
  const email = contactOf(p)?.email ?? "";
  const n = words(body), long = n > MAX_WORDS, local = /\/\/(localhost|127\.|192\.168\.|10\.)/.test(body);
  const save = async (b: object) => onSaved((await api<{ outreach: Outreach }>(`/api/outreach/${o.id}`, "PATCH", b)).outreach);
  return (
    <div className="grid gap-4 border-t border-line p-4 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div className="grid gap-3">
        <Staff p={p} full />
        {!email && <p className="text-sm text-dim">{p.locked ? "This staff's email comes with All-Season and every team plan." : "We don't have a published email for this staff. Look it up on the school's page, then add it in the To line."}</p>}
        <label><span className="label">Subject</span><input className="field" value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} /></label>
        <label><span className="label flex justify-between"><span>Email</span><span className={`tabular-nums ${long ? "text-bad" : ""}`}>{n} of {MAX_WORDS} words</span></span>
          <textarea rows={body.split("\n").reduce((all, line) => all + Math.max(1, Math.ceil(line.length / 40)), 1)} className="field field-sizing-content h-auto min-h-80 resize-y py-2.5 leading-relaxed" value={body} onChange={(e) => setBody(e.target.value)} /></label>
        {local && <p className="text-sm text-dim">The film link only opens on this computer or wifi until Tapd is online.</p>}
        {!ok && <p className="text-sm">Approve the college list before this goes to a coach. Under 18, a parent or guardian has to approve. <a href="#approve" className="font-semibold underline underline-offset-2">Go to approval</a></p>}
        <div className="flex flex-wrap items-center gap-2">
          {ok && <><a className="btn btn-go" href={`mailto:${encodeURIComponent(email).replace("%40", "@")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, "\r\n"))}`} onClick={() => setOpened(true)}>Open in Gmail / Mail</a>
          <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(`${subject}\n\n${body}`); setSaid("Email copied."); setOpened(true); } catch { setSaid("Copying is blocked here. Select the text instead."); } }}>Copy Email</button>
          {email && o.status === "Matched" && (!o.approved_at || dirty) && <button className="btn" disabled={busy || long} onClick={() => go(async () => { await save({ subject, body, approve: true }); setSaid("Approved. It goes out when you press Send Approved Emails at the top."); })}>Approve This Email</button>}</>}
          {p.questionnaire_url && <a className="btn" href={p.questionnaire_url} target="_blank" rel="noreferrer">Fill Questionnaire ↗</a>}
          {dirty && <button className="btn" disabled={busy || long} onClick={() => go(async () => { await save({ subject, body }); setSaid("Changes saved."); })}>Save changes</button>}
          {ok && opened && o.status === "Matched" && <button className="btn" disabled={busy} onClick={() => go(async () => { await save({ status: "Sent" }); setSaid("Marked as sent."); })}>I sent it</button>}
          <span className="text-sm text-dim" role="status">{said}</span><Err>{error}</Err></div>
        {ok && email && <p className="text-sm text-dim">Approving covers this email and up to two follow-ups, about a week apart, if the coach doesn&apos;t answer. They repeat your email and add: &ldquo;{FOLLOW_UP}&rdquo;</p>}
      </div>
      <fieldset><legend className="label">Status</legend>
        <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-1">{OUTREACH.map((s) => <button key={s} type="button" className="chip h-11 lg:justify-start" aria-pressed={o.status === s} disabled={busy} onClick={() => go(() => save({ status: s }))}>{s}</button>)}</div>
        <p className="mt-3 text-sm text-dim">Mark it Sent once your email goes out. It changes to Viewed when the coach opens the film link.</p>
        <p className="mt-3 text-sm text-dim">Our estimate of who {p.division} programs look for: {fit}.</p></fieldset>
    </div>
  );
}
