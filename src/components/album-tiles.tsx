import type { Tile } from "@/lib/sample";

/** The sample game's albums as pictures: a still from each, its name and how many clips are in it. */
export function AlbumTiles({ tiles, className = "" }: { tiles: Tile[]; className?: string }) {
  return (
    <ul className={`grid grid-cols-2 gap-2 ${className}`}>{tiles.map((t) => <li key={t.id} className="relative isolate flex aspect-[4/3] flex-col justify-end overflow-hidden bg-[#242424] p-3 text-[#f6f1ea]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/images/scouting/${t.id}-still.webp`} alt="" width={640} height={480} loading="lazy" className="absolute inset-0 -z-10 size-full object-cover" />
      <span aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-[#0a0a0a] via-[#0a0a0a]/45 to-transparent" />
      <span className="poster text-2xl leading-none uppercase">{t.name}</span>
      <span className="mt-1.5 w-fit bg-[#ff4d1a] px-2 py-1 text-sm leading-none font-semibold text-[#0a0a0a]">{t.n} {t.n === 1 ? t.what : `${t.what}s`}</span></li>)}</ul>
  );
}

/** One full game on the left, the albums it turns into on the right. */
export function GameToAlbums({ tiles, length }: { tiles: Tile[]; length: string }) {
  return (
    <figure>
      <div className="grid items-center gap-4 lg:grid-cols-[1fr_auto_1.25fr] lg:gap-7">
        <div><p className="mb-2 font-semibold">1. The full game goes in</p>
          <div className="relative isolate flex aspect-video flex-col justify-end overflow-hidden bg-[#242424] p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/scouting/game-still.webp" alt="A wide shot of a basketball game from the stands" width={960} height={540} loading="lazy" className="absolute inset-0 -z-10 size-full object-cover" />
            <span aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-[#0a0a0a]/90 to-transparent to-60%" />
            <span className="poster text-3xl leading-none uppercase">vs. Central High</span>
            <span aria-hidden className="mt-3 h-1.5 w-full bg-white/25"><span className="block h-full w-1/3 bg-[#ff4d1a]" /></span>
            <span className="mt-2 text-sm">Sample game, {length}</span></div></div>
        <span aria-hidden className="poster justify-self-center text-6xl leading-none text-[#ff4d1a] max-lg:rotate-90">→</span>
        <div><p className="mb-2 font-semibold">2. Their plays come back sorted</p><AlbumTiles tiles={tiles} /></div>
      </div>
      <figcaption className="mt-4 text-sm text-dim">Sample game made from stock footage. Central High is made up.</figcaption>
    </figure>
  );
}
