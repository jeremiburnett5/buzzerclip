"use client";
import Link from "next/link";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/client";
import { authUrl, planName, type Plan, type Role } from "@/lib/plans";
import { PlanChoices } from "./checkout";

export type AccountUser = { name: string; email: string; role: Role; plan: Plan; unlimited: boolean; code: string };
type Account = {
  user: AccountUser | null; demo: boolean;
  /** Whether this account's recruiting pages are open to coaches. */
  live: boolean;
  /** Whether the app can email people when slow work ends. */
  mails: boolean;
  /** Opens the upgrade window, saying why. */
  upgrade: (why: string) => void;
};
const Ctx = createContext<Account>({ user: null, demo: false, live: true, mails: false, upgrade: () => {} });
export const useAccount = () => useContext(Ctx);

export function AccountProvider({ children, ...a }: Omit<Account, "upgrade"> & { children: React.ReactNode }) {
  const [why, setWhy] = useState<string | null>(null);
  return <Ctx value={{ ...a, upgrade: setWhy }}>{children}{why && <UpgradeModal why={why} onClose={() => setWhy(null)} />}</Ctx>;
}

/** What to say while video is being worked on. Only promises an email when one can be sent. */
export function BackgroundNote({ className = "" }: { className?: string }) {
  const { mails } = useAccount();
  return <p className={`text-sm text-dim ${className}`}>You can close this tab. We&apos;ll finish in the background{mails ? " and email you when it's ready" : ""}.</p>;
}

/** Runs something a plan may be needed for. If the server says so, the upgrade window opens instead of an error. */
export function useGate() {
  const { upgrade } = useAccount();
  return async (work: () => Promise<void>) => {
    try { await work(); } catch (e) {
      if (e instanceof ApiError && (e.code === "upgrade" || e.code === "signin")) upgrade(e.message); else throw e;
    }
  };
}

function UpgradeModal({ why, onClose }: { why: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { user } = useAccount();
  useEffect(() => { dialog.current?.showModal(); }, []);
  const close = () => { dialog.current?.close(); onClose(); };
  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="upgrade-title" className="m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-ink text-chalk backdrop:bg-black/80 sm:m-auto sm:h-fit sm:max-h-[92dvh] sm:max-w-3xl sm:rounded-lg sm:border sm:border-white/10">
      <div className="grid gap-6 p-5 sm:p-7">
        <header className="flex items-start justify-between gap-4">
          <div><h2 id="upgrade-title" className="text-2xl leading-tight font-bold tracking-[-0.02em]">{user?.role === "coach" ? "Pick a team plan" : "Pick your plan"}</h2>
            <p className="mt-1.5 max-w-prose text-dim">{why}</p></div>
          <button type="button" className="btn btn-sm shrink-0" onClick={close}>Close</button></header>
        <PlanChoices role={user?.role ?? "player"} />
      </div>
    </dialog>
  );
}

// eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full page load, so every part of the app notices the change
const signOut = async () => { try { await api("/api/auth/logout", "POST"); } finally { location.assign("/"); } };

/** Sign in and Get Started, or a menu with the account's email, billing and sign out. */
export function AccountMenu({ role, app }: { role?: Role | null; app?: boolean }) {
  const { user } = useAccount();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); box.current?.querySelector("button")?.focus(); } };
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  if (!user) return <div className="flex shrink-0 items-center gap-1 sm:gap-3">
    <Link href="/login" className="px-2 py-3 text-sm font-semibold whitespace-nowrap text-chalk/75 hover:text-chalk sm:text-base">Sign in</Link>
    <Link href={authUrl("signup", { role: role ?? undefined })} className="btn btn-go btn-sm h-11">Get Started</Link></div>;
  const item = "flex min-h-11 w-full cursor-pointer items-center rounded-md px-3 text-left font-medium hover:bg-white/8";
  return (
    <div ref={box} className="relative shrink-0">
      <button type="button" aria-expanded={open} aria-controls="account-menu" aria-label={`Account: ${user.email}`} onClick={() => setOpen(!open)}
        className="grid size-9 cursor-pointer place-items-center rounded-full bg-accent font-semibold text-[#0a0a0a] transition-colors hover:bg-accent-hi">{[...user.name][0]?.toUpperCase()}</button>
      {open && <div id="account-menu" className="absolute top-full right-0 z-40 mt-2 w-64 rounded-lg border border-white/10 bg-raise p-1.5 text-sm shadow-2xl shadow-black">
        <div className="mb-1.5 border-b border-white/10 px-3 pt-2 pb-3"><p className="truncate font-semibold" title={user.email}>{user.email}</p><p className="mt-0.5 text-dim">{planName(user.plan)} plan</p></div>
        {app ? <div className="sm:hidden">{(["player", "coach"] as const).map((r) => <Link key={r} href={`/dashboard?role=${r}`} className={item} onClick={() => setOpen(false)}>{r === "player" ? "Player view" : "Coach view"}</Link>)}</div>
          : <Link href="/dashboard" className={item}>Open App</Link>}
        <Link href="/billing" className={item} onClick={() => setOpen(false)}>Billing</Link>
        <button type="button" className={item} onClick={signOut}>Sign out</button></div>}
    </div>
  );
}
