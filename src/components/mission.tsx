import Link from "next/link";
import { Arrow } from "./icons";
import { Reveal } from "./motion";
import { Photo } from "./photo";

/** A block of photos: two columns on phones, four from lg up. The first one is large. */
export function PhotoWall({ photos }: { photos: readonly (readonly [name: string, alt: string, at?: string])[] }) {
  return <Reveal><div className="grid auto-rows-[11rem] grid-cols-2 gap-2 sm:auto-rows-[15rem] lg:auto-rows-[16rem] lg:grid-cols-4">{photos.map(([name, alt, at], i) =>
    <Photo key={name} name={`athletes/${name}`} alt={alt} at={at} sizes={i ? "(min-width: 1024px) 25vw, 50vw" : "(min-width: 1024px) 50vw, 100vw"} className={`rounded-none border-0 ${i ? "" : "col-span-2 row-span-2"}`} />)}</div></Reveal>;
}

export function Mission() {
  return (
    <section id="mission" aria-labelledby="mission-title" className="tone-light"><div className="wrap py-16 md:py-24 lg:py-28">
      <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-end lg:gap-16">
        <h2 id="mission-title" className="poster text-[clamp(3.2rem,8vw,6rem)] leading-[0.86] uppercase">Every athlete deserves to be seen.</h2>
        <div><p className="text-lg leading-relaxed text-[#3d3832]">You put in the work. You deserve to be seen. Your talent is real. Let&apos;s put it in front of the coaches who can change your life. Girls and boys. High school, club and AAU. Every background. If you compete, you belong here.</p>
          <p className="mt-4 text-xl leading-snug font-semibold">We believe in you. Now let&apos;s make college coaches see it.</p>
          <Link href="/about" className="btn btn-lg mt-7 w-full sm:w-auto">Why We Built Tapd<Arrow /></Link></div>
      </div>
      <div className="mt-12 md:mt-16"><PhotoWall photos={[
        ["girls-field-hockey-celebrating", "Field hockey teammates jumping together after a win"], ["soccer-friends-happy-embrace", "Two friends smiling with their arms around each other", "50% 25%"],
        ["girls-basketball-team-huddle", "A basketball team in a huddle before a game", "50% 55%"], ["high-school-baseball-pitcher", "A pitcher throwing under a bright blue sky", "50% 40%"],
        ["family-bonding-with-football", "A family laughing together with a football", "50% 35%"]]} /></div>
    </div></section>
  );
}
