import Link from "next/link";
import { Prose } from "@/components/prose";
import { SiteShell } from "@/components/site-shell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Privacy", description: "What Tapd keeps, who can see it, and how to take it down." };

export default function Privacy() {
  return (
    <SiteShell>
      <section className="bg-[#0a0a0a]"><div className="wrap py-16 md:py-24">
        <h1 className="poster max-w-4xl text-[clamp(3.1rem,8vw,6rem)] leading-[0.86] uppercase">Privacy</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-dim">Your film, your rules. This is what Tapd keeps, who can see it, and how to take it down.</p>
        <p className="mt-2 text-dim">Updated January 1, 2027.</p>
        <Prose sections={[
          ["keep", "What we keep", <ul key="k"><li>Your name, email and a scrambled copy of your password.</li><li>The film and photos you upload, and the plays, reels and scouting albums made from them.</li><li>What you enter about an athlete: name, jersey, height, position, class year, grades, city, state, contact details, social links, and coach and parent contacts.</li><li>Your college list, the emails you draft, and when an athlete or parent approved them.</li><li>Your plan and payment records. Card numbers go to Stripe. We never see or store them.</li><li>Messages you send from the Contact page, and your email if you join an early-access list.</li></ul>],
          ["see", "Who can see it", <><p>Full games, scouting albums and drafts are only for the account that owns them, unless you share a view-only game link. You can reset that link at any time.</p><p>A recruiting page is made to be shared. Once it&apos;s on, anyone with the link can see the athlete&apos;s reels, photo and the details and contacts you put on it. You can turn the page off whenever you want.</p><p>The person who runs Tapd can reach what&apos;s on our servers when that&apos;s needed to fix a problem or answer you.</p></>],
          ["others", "Companies that help us run", <><p>We don&apos;t sell your information or your film, and we don&apos;t run ads from other companies. These services handle parts of Tapd:</p><ul><li>Stripe takes payments.</li><li>Resend sends our emails.</li><li>Our hosting company stores the site and your files.</li><li>When automatic clipping or reading a roster photo is used, still pictures from your film, or the photo, go to an AI service that finds the plays or reads the names. That&apos;s Anthropic. If we use Google&apos;s Gemini for film without a scoreboard, short pieces of that video go to Google.</li></ul><p>Tapd doesn&apos;t use face recognition. Players are found by jersey number and color.</p></>],
          ["young", "Athletes under 18", <><p>Tapd is for high school athletes and their families, coaches and teams. It isn&apos;t meant for children under 13 to use on their own.</p><p>For an athlete under 18, no email goes from Tapd to a college coach until a parent or guardian approves. A parent can take that back at any time, take the page down or ask us to delete everything.</p></>],
          ["cookies", "Cookies and page views", <><p>One cookie keeps you signed in. If an ad or link brought you here, your browser tab remembers which one until you sign up. We don&apos;t use tracking cookies.</p><p>When someone opens a recruiting page, we count the visit, the kind of device and how long they watched, so you know your film is being seen. We don&apos;t save who they are.</p></>],
          ["control", "Take it down or delete it", <><p>You can delete a game, a reel or an athlete from your account yourself. The file comes off our server right away. Backups, if our host keeps any, can take longer to clear.</p><p>To delete your whole account, or to see what we hold about you, <Link href="/contact?about=delete">send us a message</Link>. To stop emails, <Link href="/contact?about=unsubscribe">tell us here</Link>. We may have to keep payment records for taxes.</p></>],
          ["change", "Changes and questions", <p key="c">If we change this page in a way that matters, we&apos;ll update the date and say so on the site. Questions? <Link href="/contact">Contact us</Link>.</p>],
        ]} />
      </div></section>
    </SiteShell>
  );
}
