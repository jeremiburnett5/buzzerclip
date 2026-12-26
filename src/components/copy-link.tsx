"use client";
import { useState } from "react";

/** Copies a plain link to a page on this site, without any tracking code from the current address.
 * With `share`, a phone opens its own share sheet instead. */
export function CopyLink({ path, className = "", share, children }: { path: string; className?: string; share?: boolean; children: string }) {
  const [said, setSaid] = useState("");
  return <>
    <button className={`btn ${className}`} onClick={async () => {
      const url = `${location.origin}${path}`;
      if (share && navigator.share && matchMedia("(pointer: coarse)").matches) return void navigator.share({ url }).catch(() => {});
      try { await navigator.clipboard.writeText(url); setSaid(""); setSaid("Link Copied"); setTimeout(() => setSaid(""), 2500); } catch { setSaid(url); }
    }}>{said === "Link Copied" ? said : children}</button>
    <span className={said && said !== "Link Copied" ? "w-full text-sm break-all text-dim" : "sr-only"} role="status">{said}</span>
  </>;
}
