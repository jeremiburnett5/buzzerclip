import Link from "next/link";
import { Prose } from "@/components/prose";
import { SiteShell } from "@/components/site-shell";
import { REFUND } from "@/lib/plans";

export const dynamic = "force-dynamic";
export const metadata = { title: "Terms", description: "Tapd terms, including film you can upload, refunds and the fair-use policy for games on each plan." };

export default function Terms() {
  return (
    <SiteShell>
      <section className="bg-[#0a0a0a]"><div className="wrap py-16 md:py-24">
        <h1 className="poster max-w-4xl text-[clamp(3.1rem,8vw,6rem)] leading-[0.86] uppercase">Terms</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-dim">Plain rules for using Tapd. Updated January 1, 2027.</p>
        <Prose sections={[
          ["film", "Film you can upload", <><p>Athletes and families can upload film of their own games. Coaches can upload their own games and their opponents&apos; games to scout for their team.</p><p>Only upload film you&apos;re allowed to have and use. You keep your rights to it. You let Tapd store it, cut it and show it the way you choose, and nothing more.</p><p>You can&apos;t resell clipping, or sell film or albums made from games that aren&apos;t yours. Scouting albums are for your own team and staff.</p></>],
          ["fair-use", "Fair use", <><p>Each plan includes unlimited games for that athlete or team, subject to fair use.</p><p>Fair use means the account is used for that athlete&apos;s games, or for a team&apos;s own games and the opponents it&apos;s scouting. It is not for reselling.</p><p>If an account goes far past what an athlete or team would normally play, we take a look and may contact you. Going past that mark doesn&apos;t stop your account.</p><p>Automatic clipping spends a limited amount of computer time on each game. If a game reaches that limit, Tapd keeps what it found, tells you which part wasn&apos;t searched, and you can add those plays by hand.</p></>],
          ["plans", "Plans", <><p>Your first upload is free, with no card: one full game, sorted and tagged. You pay when you want finished reels, a live recruiting page or coach emails. Team and Program plans renew each month or year, and so does All-Season, until you cancel.</p><p>The Single-Team plan covers 1 roster of up to 15 players. More than one team needs the Full Program plan.</p></>],
          ["refunds", "Refunds and canceling", <p key="r">{REFUND}</p>],
          ["results", "What we can and can't promise", <p key="p">No one can promise an offer, a scholarship or a reply from a coach, and we don&apos;t. Check every play before you share a reel. Automatic clipping can miss plays or get one wrong.</p>],
          ["outreach", "Emails to coaches", <p key="o">You approve every email before it&apos;s sent. For an athlete under 18, a parent or guardian has to approve too. Keep what you write true, and stop writing to a coach who asks you to.</p>],
          ["account", "Your account", <p key="a">Keep your password to yourself. Don&apos;t post anyone&apos;s film to embarrass or bully them. We can close accounts that break these rules. See <Link href="/privacy">Privacy</Link> for what we keep, or <Link href="/contact">contact us</Link> with a question.</p>],
        ]} />
      </div></section>
    </SiteShell>
  );
}
