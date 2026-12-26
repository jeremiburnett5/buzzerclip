import Link from "next/link";
import { DemoNote } from "@/components/demo-note";
import { Photo, PlayTags } from "@/components/photo";
import { Pricing } from "@/components/pricing";
import { Arrow, Play } from "@/components/icons";
import { Reveal, CountUp } from "@/components/motion";
import { Waitlist } from "@/components/waitlist";
import { sample } from "@/lib/sample";
import { Gallery } from "./gallery";
import "./landing.css";

export const dynamic = "force-dynamic";

function Wordmark() {
  return <Link href="/" className="word" aria-label="Tapd home"><svg viewBox="0 0 42 32" width="41" aria-hidden><path fill="currentColor" d="M7 1h35l-4 8H26L15 31H5L16 9H3zM27 13l12 8-21 10z"/></svg>TAPD</Link>;
}

export default function Landing() {
  const s = sample();
  const page = s.player ? `/p/${s.player.slug}?preview=1` : "/athlete";
  const film = s.game ? `/games/${s.game.id}` : "/dashboard";
  return <div className="court">
    <header><Wordmark/><nav><a href="#how">How it works</a><Link href={film}>Film room</Link><Link href={page}>Recruiting</Link><a href="#pricing">Pricing</a></nav>
      <Link className="open" href="/dashboard">Open App <Arrow/></Link></header>
    <main>
      <section className="cover">
        <Gallery/>
        <div className="pitch">
          <div className="kicker"><i/>Basketball recruiting</div>
          <h1>Play hard.<br/><em>Get seen.</em></h1>
          <p>Turn game film into highlight reels, a recruiting profile and a list of colleges that fit your game.</p>
          <div className="actions"><Link href="/athlete?new" className="start">Start Free Preview <Arrow/></Link>
          <Link className="watch" href={film}><span><Play/></span>{s.game ? "Explore Demo Film Room" : "Open the film room"}</Link></div>
        </div>
      </section>
      <DemoNote/>
      <section id="how">
        <div className="kicker"><i/>How it works</div>
        <h2>From tipoff to <em>inbox.</em></h2>
        <div className="steps">
          <Reveal><Link href={film}>
            <Photo name="film-room" alt="A player rising to the basket in the gym" at="50% 32%" className="scene">
              <PlayTags ids={["three","steal","finish","assist"]} on="finish"/>
            </Photo>
            <h3><small>01</small> Tag your plays <Arrow/></h3></Link>
            <p>Upload a game or record courtside. Tap a jersey and a play to save the action leading up to it.</p></Reveal>
          <Reveal><Link href="/athlete?new">
            <div className="formats">
              <Photo name="game-action" alt="A player dunking over defenders" at="50% 18%" className="scene"><b>16:9 &nbsp; Coach reel</b></Photo>
              <Photo name="social-action" alt="A player dribbling up the court" at="58% 50%" className="vertical"><b>9:16<br/>Social reel</b></Photo>
            </div>
            <h3><small>02</small> Cut both reels <Arrow/></h3></Link>
            <p>Star your best plays. Tapd builds a widescreen reel for coaches and a vertical cut for social.</p></Reveal>
          <Reveal><Link href={page}>
            <div className="bio">
              <div><Photo name="athlete-portrait" alt="" at="50% 24%" className="size-20 shrink-0" zoom/>
                <div><strong>{s.player?.name ?? "Marcus Hill"}</strong><p>{s.looks.height} {s.looks.position} · {s.looks.gpa} GPA</p></div></div>
              <small>College matches</small>
              {s.top.slice(0,2).map(m=><div key={m.program.id}>{m.program.name}<b><CountUp value={m.score}/> / 100</b></div>)}
            </div>
            <h3><small>03</small> Reach coaches <Arrow/></h3></Link>
            <p>Find programs that fit your position and grades. Send coaches one link with your film and stats.</p>
            <Link className="sample" href={page}>View Sample Recruiting Page <Arrow/></Link></Reveal>
        </div>
      </section>
      <Pricing/>
      <section className="nextsport"><h3>Next up: football, soccer &amp; volleyball</h3><Waitlist/></section>
    </main>
    <footer><Wordmark/><span>Sample players and film · Photography from Pexels</span></footer>
  </div>;
}
