"use client";

export class ApiError extends Error { constructor(message: string, readonly code?: string) { super(message); } }

export async function api<T = { ok: true }>(url: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(url, { method, ...(body !== undefined && { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }) })
    .catch(() => { throw new Error("Could not reach the app. Check your connection."); });
  const j = await res.json().catch(() => ({ error: `Something went wrong (${res.status}).` }));
  if (!res.ok) throw new ApiError(j.error ?? "Something went wrong.", j.code);
  return j as T;
}

const says = (body: string): string | undefined => { try { return JSON.parse(body).error; } catch { return undefined; } };

/** Uploads the film for a game. `onSent` gets how much has gone up, from 0 to 1. */
export const sendFilm = (game: string, file: File, onSent: (part: number) => void) => new Promise<void>((ok, no) => {
  const x = new XMLHttpRequest();
  x.open("PUT", `/api/games/${game}/file`);
  x.upload.onprogress = (p) => onSent(p.loaded / p.total);
  x.onload = () => x.status < 300 ? ok() : no(new Error(says(x.responseText) ?? "The upload failed. Try again."));
  x.onerror = () => no(new Error("The upload was interrupted."));
  x.send(file);
});
