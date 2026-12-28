"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { Err, useSubmit } from "./forms";

/** The view-only link to a game: copy it, swap it for a new one, or turn it off. */
export function ShareLink({ game, title, sample, onClose }: { game: string; title: string; sample: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { busy, error, go } = useSubmit();
  // Anyone can already open the sample game, so its own address does the job.
  const [url, setUrl] = useState<string | null>(() => (sample ? location.href.split("?")[0] : null)), [said, setSaid] = useState(""), [sure, setSure] = useState(false);
  const make = (reset = false) => go(async () => {
    const { path } = await api<{ path: string }>(`/api/games/${game}/share`, "POST", { reset });
    setUrl(location.origin + path); setSure(false); setSaid(reset ? "New link made. The old one no longer works." : "");
  });
  useEffect(() => {
    dialog.current?.showModal();
    if (!sample) make();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const close = () => { dialog.current?.close(); onClose(); };
  const copy = async () => { try { await navigator.clipboard.writeText(url!); setSaid("Link copied."); } catch { setSaid("Copying is blocked here. Select the link and copy it yourself."); } };
  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="share-title" className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-lg border border-white/10 bg-panel text-chalk backdrop:bg-black/75">
      <div className="grid gap-4 p-5">
        <div className="flex items-start justify-between gap-4"><div className="min-w-0"><h2 id="share-title" className="text-xl leading-tight font-bold tracking-[-0.02em]">Share with Team</h2><p className="mt-0.5 text-sm break-words text-dim">{title}</p></div>
          <button type="button" className="btn btn-sm shrink-0" onClick={close}>Close</button></div>
        <p className="text-dim">Anyone with this link can watch the film, filter plays and read the box score. They don&apos;t need an account, and they can&apos;t change anything. Your notes stay private.</p>
        {url && <><input readOnly aria-label="View-only link" className="field text-sm" value={url} onFocus={(e) => e.currentTarget.select()} />
          <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-go" onClick={copy}>Copy Link</button>
            {typeof navigator !== "undefined" && navigator.maxTouchPoints > 0 && !!navigator.share && <button type="button" className="btn" onClick={() => navigator.share({ title, url }).catch(() => {})}>Send</button>}
            {!sample && <button type="button" className={`btn ${sure ? "border-bad text-bad" : ""}`} disabled={busy} onBlur={() => setSure(false)} onClick={() => (sure ? make(true) : setSure(true))}>{sure ? "Stop the old link working" : "Reset Link"}</button>}
            {!sample && <button type="button" className="btn" disabled={busy} onClick={() => go(async () => { await api(`/api/games/${game}/share`, "DELETE"); setUrl(null); setSaid("Link turned off. Nobody can open it now."); })}>Turn Off</button>}</div></>}
        {!url && !busy && !sample && <button type="button" className="btn btn-go justify-self-start" onClick={() => make()}>Make a New Link</button>}
        <p className="min-h-5 text-sm text-dim" role="status">{!url && busy ? "Making the link" : said}</p>
        <Err>{error}</Err>
      </div>
    </dialog>
  );
}
