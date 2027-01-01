"use client";
import Link from "next/link";
import { useState } from "react";
import { OpenApp } from "./role";

const NAV = [["How It Works", "/how-it-works"], ["Sports", "/sports"], ["Pricing", "/pricing"], ["About", "/about"]] as const;

export function SiteNav({ plain }: { plain?: boolean }) {
  const [open, setOpen] = useState(false);
  if (plain) return <Link href="/login" className="py-3 text-sm font-semibold text-chalk/80 hover:text-chalk">Sign in</Link>;
  return (
    <div className="flex items-center gap-3 sm:gap-6">
      <nav aria-label="Main" className="hidden items-center gap-7 text-sm font-semibold tracking-wide uppercase lg:flex">
        {NAV.map(([text, href]) => <Link key={href} href={href} className="py-3 text-chalk/75 transition-colors hover:text-chalk">{text}</Link>)}
      </nav>
      <OpenApp />
      <button type="button" className="grid size-11 place-items-center border border-white/20 lg:hidden" aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen((v) => !v)}>
        <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
        <span aria-hidden className="flex w-4 flex-col gap-1"><span className="h-0.5 bg-chalk" /><span className="h-0.5 bg-chalk" /><span className="h-0.5 bg-chalk" /></span>
      </button>
      {open && <nav id="site-menu" aria-label="Main" className="absolute inset-x-0 top-full border-b border-white/10 bg-[#0a0a0a] px-5 py-3 lg:hidden">
        {NAV.map(([text, href]) => <Link key={href} href={href} onClick={() => setOpen(false)} className="block py-3 text-lg font-semibold uppercase">{text}</Link>)}
        <Link href="/parents" onClick={() => setOpen(false)} className="block py-3 text-lg font-semibold uppercase">Parents</Link>
        <Link href="/coaches" onClick={() => setOpen(false)} className="block py-3 text-lg font-semibold uppercase">Coaches</Link>
      </nav>}
    </div>
  );
}
