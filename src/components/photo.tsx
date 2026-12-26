import { PLAY_TYPES } from "@/lib/types";

/** A home page photo with a dark fade at the bottom, so labels on top stay readable. `deep` darkens the whole lower half. */
export function Photo({ name, alt, className = "", at = "50% 50%", eager, zoom, deep, children }: { name: string; alt: string; className?: string; at?: string; eager?: boolean; zoom?: boolean; deep?: boolean; children?: React.ReactNode }) {
  return (
    <div className={`relative isolate overflow-hidden rounded-2xl border border-white/10 bg-raise ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/images/${name}.jpg`} alt={alt} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} className={`absolute inset-0 -z-10 size-full object-cover ${zoom ? "origin-[49.5%_36%] scale-[2.4]" : ""}`} style={{ objectPosition: at }} />
      {children && <div className={`absolute inset-0 -z-10 bg-linear-to-t ${deep ? "from-[#09090B] from-10% via-[#09090B]/75 via-35% to-transparent to-65%" : "from-[#09090B]/80 via-[#09090B]/20 to-transparent"}`} />}
      {children}
    </div>
  );
}

/** Play labels as they look in the film room. `on` is the play in the photo. */
export function PlayTags({ ids, on }: { ids: string[]; on?: string }) {
  return (
    <ul aria-label="Example play tags" className="flex flex-wrap gap-1.5 sm:gap-2">{ids.map((id) => {
      const t = PLAY_TYPES.find((x) => x.id === id)!;
      return <li key={id} className={`inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-semibold sm:h-10 sm:px-4 sm:text-base ${id === on ? "bg-accent text-white" : "bg-ink/85"}`}>
        {id !== on && <span className="h-3.5 w-1 rounded-sm" style={{ background: t.color }} />}{t.label}</li>;
    })}</ul>
  );
}
