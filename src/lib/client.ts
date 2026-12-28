"use client";

export class ApiError extends Error { constructor(message: string, readonly code?: string) { super(message); } }

export async function api<T = { ok: true }>(url: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(url, { method, ...(body !== undefined && { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }) })
    .catch(() => { throw new Error("Could not reach the app. Check your connection."); });
  const j = await res.json().catch(() => ({ error: `Something went wrong (${res.status}).` }));
  if (!res.ok) throw new ApiError(j.error ?? "Something went wrong.", j.code);
  return j as T;
}

/** One request that reports how much has gone up. A connection that goes quiet for a minute counts as dropped. */
const put = (url: string, body: Blob, onSent: (bytes: number) => void) => new Promise<{ status: number; body: { error?: string; code?: string; received?: number; done?: boolean } }>((ok, no) => {
  const x = new XMLHttpRequest();
  let quiet: ReturnType<typeof setTimeout> | undefined;
  const alive = () => { clearTimeout(quiet); quiet = setTimeout(() => x.abort(), 60_000); };
  x.open("PUT", url);
  x.upload.onprogress = (p) => { alive(); onSent(p.loaded); };
  x.onloadend = () => { clearTimeout(quiet); if (!x.status) return no(new Error("dropped")); let j = {}; try { j = JSON.parse(x.responseText); } catch { /* not from the app */ } ok({ status: x.status, body: j }); };
  alive(); x.send(body);
});

const PIECE = 10 * 2 ** 20, TRIES = 10;
const online = () => navigator.onLine ? null : new Promise<void>((r) => window.addEventListener("online", () => r(), { once: true }));

/** Uploads the film for a game. `onSent` gets how much has gone up, from 0 to 1, and whether the connection is down.
 * Big films go in 10 MB pieces. A piece that fails is sent again, and choosing the same file later carries on from the last one that arrived. */
export async function sendFilm(game: string, file: File, onSent: (part: number, lost: boolean) => void) {
  const url = `/api/games/${game}/file`, whole = file.size <= PIECE;
  const which = `size=${file.size}&key=${encodeURIComponent(`${file.name.slice(-120)}|${file.lastModified}`)}`;
  const check = () => api<{ received: number; done: boolean; error: string | null }>(`${url}?${which}`);
  let at = whole ? 0 : (await check()).received, last = false, fails = 0;
  for (;;) {
    try {
      // If every byte is in but the last answer got lost, sending the final byte again finishes the job.
      at = Math.min(at, file.size - 1);
      const end = whole ? file.size : Math.min(file.size, at + PIECE), from = at;
      last = end === file.size;
      onSent(from / file.size, false);
      const r = await put(whole ? url : `${url}?offset=${from}&${which}`, file.slice(from, end), (n) => onSent(Math.min(1, (from + n) / file.size), false));
      if (r.status < 300) { if (whole || r.body.done) { onSent(1, false); return; } fails = 0; at = r.body.received ?? end; continue; }
      if (fails && r.body.code === "done") { onSent(1, false); return; }
      if (r.status < 500 && r.status !== 408 && r.status !== 429) throw new ApiError(r.body.error ?? "The upload failed. Try again.", r.body.code);
    } catch (e) { if (e instanceof ApiError) throw e; }
    if (++fails >= TRIES) throw new Error("The connection keeps dropping. Your upload is saved up to here, so try again when it's back.");
    onSent(at / file.size, true);
    await online();
    await new Promise((r) => setTimeout(r, Math.min(15_000, 500 * 2 ** fails)));
    const now = await check().catch(() => null);
    if (now?.done) { onSent(1, false); return; }
    // Everything arrived and then the video itself turned out to be bad.
    if (now?.error && last && !whole && !now.received) throw new Error(now.error);
    if (now && !whole) at = now.received;
  }
}
