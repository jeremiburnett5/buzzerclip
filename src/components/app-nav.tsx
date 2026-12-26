"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const LINKS = [["/film-room", "Film Room", "/games"], ["/athlete", "Athletes", "/athlete"]];
const SIDES = [["player", "Player"], ["coach", "Coach"]] as const;

/** The links and the Player or Coach switch in the top bar. */
export function AppNav() {
  const path = usePathname(), q = useSearchParams();
  const side = path === "/dashboard" ? (q.get("role") === "coach" ? "coach" : "player")
    : path.startsWith("/teams") || (path.startsWith("/games") && !q.has("player")) ? "coach"
      : path.startsWith("/ambassadors") ? null : "player";
  return (
    <div className="flex h-full min-w-0 flex-1 items-center justify-between gap-3">
      <nav aria-label="Main" className="flex h-full items-center gap-4 text-sm font-medium sm:gap-6">
        {LINKS.map(([href, label, under]) => <Link key={href} href={href} prefetch={false} aria-current={path.startsWith(under) ? "page" : undefined}
          className="flex h-full items-center whitespace-nowrap text-dim hover:text-chalk aria-[current]:text-chalk">{label}</Link>)}
      </nav>
      <nav aria-label="Player or coach" className="flex shrink-0 rounded-md bg-white/7 p-0.5 text-sm font-medium">
        {SIDES.map(([id, label]) => <Link key={id} href={`/dashboard?role=${id}`} aria-current={side === id || undefined}
          className="grid h-9 place-items-center rounded-[5px] px-2.5 text-dim hover:text-chalk aria-[current]:bg-white/14 aria-[current]:text-chalk sm:px-4">{label}</Link>)}
      </nav>
    </div>
  );
}
