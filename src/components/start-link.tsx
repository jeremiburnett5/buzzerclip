"use client";
import Link from "next/link";
import type { Role } from "@/lib/plans";
import { withUtm, type Utm } from "@/lib/utm";
import { useStart } from "./role";

/** An ad page's one button. `plain` is the outlined version, for a second button beside an orange one. The tracking parts go along in the address too, in case the browser won't keep them. */
export function StartLink({ role, utm, plain, className = "", children }: { role: Role; utm?: Utm; plain?: boolean; className?: string; children: React.ReactNode }) {
  const to = useStart()(role);
  return <Link href={utm && to.startsWith("/signup") ? withUtm(to, utm) : to} className={`btn btn-lg w-full sm:w-auto ${plain ? "border-white/50" : "btn-go"} ${className}`}>{children}</Link>;
}
