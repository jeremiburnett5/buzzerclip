"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { Err, useSubmit } from "./forms";

/** For the owner: makes a password link to send to whoever wrote in. */
export function ResetLink({ id, email }: { id: string; email: string }) {
  const [url, setUrl] = useState(""), { busy, error, go } = useSubmit();
  if (url) return <label className="block w-full"><span className="label">Send this only to {email}. It works once, for an hour.</span><input readOnly className="field" value={url} onFocus={(e) => e.currentTarget.select()} /></label>;
  return <><button type="button" className="btn" disabled={busy} onClick={() => go(async () => setUrl((await api<{ url: string }>(`/api/contact/${id}`, "POST")).url))}>Make Password Link</button><Err>{error}</Err></>;
}
