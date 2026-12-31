"use client";
import Link from "next/link";
import type { Role } from "@/lib/plans";
import { withUtm, type Utm } from "@/lib/utm";
import { useStart } from "./role";

/** An ad page's one button. The tracking parts go along in the address too, in case the browser won't keep them. */
export function StartLink({ role, utm, className = "", children }: { role: Role; utm?: Utm; className?: string; children: React.ReactNode }) {
  const to = useStart()(role);
  return <Link href={utm && to.startsWith("/signup") ? withUtm(to, utm) : to} className={`btn btn-go btn-lg w-full sm:w-auto ${className}`}>{children}</Link>;
}
