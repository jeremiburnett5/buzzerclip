"use client";
import Link from "next/link";
import { authUrl } from "@/lib/plans";
import { AccountMenu, useAccount } from "./account-ui";
import { createContext, useContext, useState } from "react";
import { Slide } from "./motion";

import type { Role } from "@/lib/plans";
export type { Role };
export const ROLES = [["player", "Player / Parent"], ["coach", "Coach / Team"]] as const;
const Picked = createContext<{ picked: Role | null; pick: (r: Role) => void }>({ picked: null, pick: () => {} });

/** Shares the visitor's choice between the hero, How It Works and pricing. */
export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [picked, pick] = useState<Role | null>(null);
  return <Picked value={{ picked, pick }}>{children}</Picked>;
}

export function useRole() {
  const { picked, pick } = useContext(Picked);
  return { picked, pick, role: picked ?? "player" };
}

/** A small set of options where one is always on. */
export function Segmented<T extends string>({ label, options, value, onPick, className = "" }: { label: string; options: readonly (readonly [T, string])[]; value: T; onPick: (v: T) => void; className?: string }) {
  return (
    <div role="group" aria-label={label} className={`grid auto-cols-fr grid-flow-col rounded-lg border border-white/10 bg-white/5 p-1 ${className}`}>
      {options.map(([id, text]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onPick(id)}
        className="relative isolate h-11 cursor-pointer rounded-md px-4 text-sm font-semibold whitespace-nowrap text-chalk/75 transition-colors hover:text-chalk aria-pressed:text-[#0a0a0a] sm:text-base">
        {value === id && <Slide group={label} className="rounded-md bg-accent" />}{text}</button>)}
    </div>
  );
}

/** The top right corner of the homepage. */
export function OpenApp() {
  const { picked } = useRole(), { user, demo } = useAccount();
  return <div className="flex items-center gap-3 sm:gap-4">
    {(user || demo) && <Link href={picked ? `/dashboard?role=${picked}` : "/dashboard"} className={`btn btn-sm sm:h-10 ${user ? "btn-go" : "max-sm:hidden"}`}>Open App</Link>}
    <AccountMenu role={picked} /></div>;
}

/** Where "start" buttons lead: into the app, or to a new account first. */
export function useStart() {
  const { user, demo } = useAccount();
  return (role: Role) => {
    const next = role === "coach" ? "/dashboard?role=coach" : "/athlete?new";
    return user || demo ? next : authUrl("signup", { role, next });
  };
}
