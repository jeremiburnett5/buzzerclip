"use client";
import Link from "next/link";
import { createContext, useContext, useState } from "react";
import { Slide } from "./motion";

export type Role = "player" | "coach";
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
        className="relative isolate h-11 cursor-pointer rounded-md px-4 text-sm font-semibold whitespace-nowrap text-chalk/75 transition-colors hover:text-chalk aria-pressed:text-white sm:text-base">
        {value === id && <Slide group={label} className="rounded-md bg-accent" />}{text}</button>)}
    </div>
  );
}

/** Opens the side the visitor picked, or asks when they haven't. */
export function OpenApp() {
  const { picked } = useRole();
  return <Link href={picked === "coach" ? "/dashboard?role=coach" : picked === "player" ? "/athlete" : "/dashboard"} className="btn btn-go btn-sm sm:h-10">Open App</Link>;
}
