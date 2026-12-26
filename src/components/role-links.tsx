import Link from "next/link";

/** Switches between the player and coach sides of the app. */
export function RoleLinks({ on }: { on: "player" | "coach" }) {
  return (
    <nav aria-label="Player or coach" className="mb-8 grid max-w-sm grid-cols-2 rounded-lg border border-white/10 bg-white/5 p-1 text-center text-sm font-semibold sm:text-base">
      {([["player", "Player / Parent", "/athlete"], ["coach", "Coach / Team", "/dashboard?role=coach"]] as const).map(([id, label, href]) =>
        <Link key={id} href={href} aria-current={on === id ? "page" : undefined} className="grid h-11 place-items-center rounded-md text-chalk/75 transition-colors hover:text-chalk aria-[current]:bg-accent aria-[current]:text-white">{label}</Link>)}
    </nav>
  );
}
