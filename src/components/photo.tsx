/** A home page photo with a dark fade at the bottom, so labels on top stay readable. `deep` darkens the whole lower half. */
export function Photo({ name, alt, className = "", at = "50% 50%", eager, zoom, deep, children }: { name: string; alt: string; className?: string; at?: string; eager?: boolean; zoom?: boolean; deep?: boolean; children?: React.ReactNode }) {
  return (
    <div className={`relative isolate overflow-hidden rounded-lg border border-white/10 bg-raise ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/images/${name}.jpg`} alt={alt} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} className={`absolute inset-0 -z-10 size-full object-cover ${zoom ? "origin-[49.5%_36%] scale-[2.4]" : ""}`} style={{ objectPosition: at }} />
      {(children || deep) && <div className={`absolute inset-0 -z-10 bg-linear-to-t ${deep ? "from-[#09090B] from-10% via-[#09090B]/75 via-35% to-transparent to-65%" : "from-[#09090B]/80 via-[#09090B]/20 to-transparent"}`} />}
      {children}
    </div>
  );
}
