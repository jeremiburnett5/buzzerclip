"use client";
import { useState } from "react";

/** Copies a plain link to a page on this site, without any tracking code from the current address. */
export function CopyLink({ path, className = "", children }: { path: string; className?: string; children: string }) {
  const [said, setSaid] = useState("");
  return <>
    <button className={`btn ${className}`} onClick={async () => {
      const url = `${location.origin}${path}`;
      try { await navigator.clipboard.writeText(url); setSaid(""); setSaid("Link Copied"); setTimeout(() => setSaid(""), 2500); } catch { setSaid(url); }
    }}>{said === "Link Copied" ? said : children}</button>
    <span className={said && said !== "Link Copied" ? "w-full text-sm break-all text-dim" : "sr-only"} role="status">{said}</span>
  </>;
}
