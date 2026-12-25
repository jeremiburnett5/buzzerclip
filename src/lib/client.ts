"use client";

export async function api<T = { ok: true }>(url: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(url, { method, ...(body !== undefined && { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }) })
    .catch(() => { throw new Error("Could not reach the app. Check your connection."); });
  const j = await res.json().catch(() => ({ error: `Something went wrong (${res.status}).` }));
  if (!res.ok) throw new Error(j.error ?? "Something went wrong.");
  return j as T;
}
