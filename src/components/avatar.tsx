import type { Player } from "@/lib/types";

/** The player's photo, or their jersey number as a monogram. */
export function Avatar({ player: p, className = "" }: { player: Pick<Player, "id" | "name" | "jersey" | "photo">; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (p.photo) return <img src={`/media/photo/${p.id}?v=${p.photo}`} alt={p.name} className={`bg-raise object-cover ${className}`} />;
  return <span role="img" aria-label={`Number ${p.jersey}`} className={`num grid shrink-0 place-items-center overflow-hidden bg-accent leading-none font-bold tracking-[-0.04em] text-[#0a0a0a] ${className}`}>{p.jersey}</span>;
}
