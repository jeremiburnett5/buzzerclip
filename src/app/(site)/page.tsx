import Link from "next/link";
import { DemoNote } from "@/components/demo-note";
import { Photo, PlayTags } from "@/components/photo";
import { Pricing } from "@/components/pricing";
import { Arrow, Play } from "@/components/icons";
import { Reveal, CountUp, Fill } from "@/components/motion";
import { Waitlist } from "@/components/waitlist";
import { sample } from "@/lib/sample";
import { Audience } from "./audience";
import "./landing.css";

export const dynamic = "force-dynamic";

function Wordmark() {
  return <Link href="/" className="word" aria-label="Tapd home"><svg viewBox="0 0 42 32" width="41" aria-hidden><path fill="currentColor" d="M7 1h35l-4 8H26L15 31H5L16 9H3zM27 13l12 8-21 10z"/></svg>TAPD</Link>;
}

const comparisons = [
  ["Price", "$9/game · $149/yr · $799/yr team", "$1,500–$4,000/yr per high school program", "$2,000–$4,000+", "$150+/game"],
  ["Turnaround", "Minutes after tagging", "Depends on analysis package", "Can take weeks", "3–7 days"],
  ["No team required?", "Yes — upload tonight", "Team access for school plans", "Yes", "Yes"],
  ["16:9 + 9:16 reels", "Both built from one tap", "Check plan and export options", "Varies by package", "May cost extra"],
  ["College matches + emails", "Under-75-word drafts with All-Season", "Recruiting tools vary by plan", "Varies by service", "Typically editing only"],
];

const questions = [
  ["Do I need my coach or a Hudl account?", "No. Start with a video you have permission to use, including phone footage or an exported game file."],
  ["Do I have to cut every clip myself?", "No. Tap the jersey and play. Tapd includes the action leading up to the tap. Star plays to move them to the front of both reels."],
  ["What does the $9 pass cover?", "One game, a coach reel, a vertical social reel and your recruiting page. A valid player promo code brings it down to $7."],
  ["Does Tapd email coaches for me?", "You review and send each draft. Replace any sample contact with a verified address from the college staff directory. Your tracker shows when someone follows the film link."],
];

function Scoreboard() {
  return <section className="scoreboard pad bg-[#F4F4F5] text-[#09090B]">
    <div className="eyebrow">Tapd vs. the old way</div>
    <h2 className="text-4xl sm:text-5xl">Stop overpaying to wait.</h2>
    <div tabIndex={0} role="region" aria-label="Compare four options" className="overflow-x-auto">
      <table><thead><tr>{["Compare","Tapd","Hudl","Recruiting Agencies","Freelance Editors"].map(x=><th key={x} scope="col">{x}</th>)}</tr></thead>
        <tbody>{comparisons.map(([title,...cells])=><tr key={title}><th scope="row">{title}</th>{cells.map(cell=><td key={cell}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
    <p>Based on <a href="https://www.hudl.com/pricing/high-school" className="underline">Hudl’s published US school plans</a>. Agency and editor prices and timelines are illustrative. Services vary.</p>
  </section>;
}

function FilmRoom({data}: {data: ReturnType<typeof sample>}) {
  const duration = data.game?.duration || 240;
  const roster = Array.from(new Set(data.tags.map(t=>t.jersey).filter(Boolean))).slice(0,5);
  return <div className="studio lg:[transform:perspective(1400px)_rotateY(-5deg)_rotateX(2deg)]">
    <div className="studioBar"><b>FILM ROOM</b><span>Game breakdown</span></div>
    <div className="stage">
      <Photo name="film-room" alt="Finishing at the rim" at="50% 33%" className="aspect-video rounded-none! border-0!"><Play/></Photo>
      <div className="breakdown"><b>By player</b>
        {roster.map(j=><div key={j}><span>#{j}</span>{data.tags.filter(t=>t.jersey===j).length} plays</div>)}
        {!roster.length && <div>Tag by jersey</div>}
      </div>
    </div>
    <div className="track" aria-hidden>{data.tags.map(t=><i key={t.id} style={{left:`${t.start/duration*100}%`,width:`${(t.end-t.start)/duration*100}%`}}/>)}</div>
    <div className="jerseys"><b>All jerseys</b>{roster.map(j=><span key={j}>#{j}</span>)}</div>
    <PlayTags ids={["three","steal","finish","assist"]} on="finish"/>
  </div>;
}

export default function Landing() {
  const s = sample();
  const page = `/p/${s.player?.slug ?? "marcus-hill-n8y2bm"}?preview=1`;
  const film = s.game ? `/games/${s.game.id}` : "/dashboard";
  return <div className="court">
    <header><Wordmark/><nav><a href="#how">How it works</a><Link href={film}>Film room</Link><Link href={page}>Recruiting</Link><a href="#pricing">Pricing</a></nav>
      <Link className="open" href="/dashboard">Open App <Arrow/></Link></header>
    <main>
      <section className="hero">
        <div>
          <p className="eyebrow">While other players wait days for film, yours is already in a coach’s inbox.</p>
          <h1>From game film<br/> to college coaches<br/> <em>in minutes.</em></h1>
          <p className="lead">Your coach doesn’t have to buy Hudl. Recruiting agencies can charge $2,000+. Editors can charge $150 a game. Upload your film, tap the plays, and leave with your coach reel, 9:16 social cut, recruiting page, and matched college programs tonight.</p>
          <div className="actions"><Link className="start" href="/athlete?new">Build My First Reel Now <Arrow/></Link>
            <Link className="open" href={page}>View Sample Recruiting Page</Link></div>
        </div>
        <div className="cluster halo">
          <Photo name="hero-dunk" eager alt="A player hanging from the rim after a dunk" at="50% 23%" className="dunk">
            <span className="caption">Game film &nbsp; / &nbsp; Basketball</span>
          </Photo>
          <Link href={page} className="player float">
            <Photo name="athlete-portrait" eager alt="" zoom at="50% 24%" className="headshot"/>
            <div><strong>Marcus Hill</strong><span>6&apos;2&quot; PG · 3.8 GPA</span></div><Arrow/>
          </Link>
          <div className="rating float"><strong>{s.top[0]?.score ?? 92}<small>/100</small></strong> Match</div>
          <div className="export float"><span>✓</span>16:9 + 9:16 Export Ready</div>
        </div>
      </section>
      <DemoNote/>
      <Audience/>
      <section className="split pad">
        <div><div className="eyebrow">Highlight reels</div>
          <h2 className="text-4xl sm:text-5xl">One tap. Coach reel + viral cut. Zero editors.</h2>
          <p className="lead">Star your best plays. Send the widescreen reel to coaches and post the vertical cut while the game is still fresh.</p>
          <Link className="start" href="/athlete?new">Build My First Reel Now <Arrow/></Link></div>
        <Reveal className="formats halo">
          <Photo name="game-action" alt="Two-handed dunk over defenders" at="50% 15%" className="wide aspect-video"><b>16:9 · Intro card</b></Photo>
          <Photo name="social-action" alt="Dribbling up the court" at="58% 50%" className="tall aspect-[9/16]"><b>9:16 · Vertical reel</b></Photo>
        </Reveal>
      </section>
      <section className="split reverse band pad">
        <div><div className="eyebrow">Team film room</div>
          <h2 className="text-4xl sm:text-5xl">Nearly half the price of Hudl. None of the wait.</h2>
          <p className="lead">Timeline, jersey filters, and 1–9 hotkey tagging your staff already knows. Works with existing Hudl exports or sideline phone video—$799/yr for the whole roster.</p>
          <Link className="open" href={film}>Explore Demo Film Room <Arrow/></Link></div>
        <Reveal className="halo"><FilmRoom data={s}/></Reveal>
      </section>
      <section className="split pad">
        <div><div className="eyebrow">College matches</div>
          <h2 className="text-4xl sm:text-5xl">Stop guessing which coaches to email.</h2>
          <p className="lead">Skip blind DMs to random D1 schools. Tapd ranks college programs by your height, position, region and GPA, then drafts a film-first email in under 75 words.</p>
          <ul className="my-6 list-inside list-disc marker:text-accent-hi"><li>See when coaches view your recruiting page</li></ul>
          <Link href={page} className="open">View Sample Recruiting Page <Arrow/></Link></div>
        <Reveal className="matches"><div className="studioBar"><b>Marcus Hill</b><span>Program fit</span></div>
          {s.top.map(({program,score})=><div key={program.id}><b>{program.name}</b><small>{program.division} · {program.state}</small>
            <strong><CountUp value={score}/> / 100</strong><div className="meter"><Fill percent={score} className="bg-accent-hi"/></div></div>)}
        </Reveal>
      </section>
      <Scoreboard/>
      <Pricing/>
      <section className="faq"><h2 className="text-4xl sm:text-5xl">FAQ</h2>
        <div>{questions.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
      <section className="nextsport"><h2 className="text-4xl sm:text-5xl">Live for basketball.<br/> Football, soccer &amp; volleyball next.</h2><Waitlist/></section>
    </main>
    <footer><Wordmark/><span>Sample players and film · Photography from Pexels</span></footer>
  </div>;
}
