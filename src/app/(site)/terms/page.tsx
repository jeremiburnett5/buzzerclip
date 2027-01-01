import { SiteShell } from "@/components/site-shell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Terms", description: "Tapd terms, including the fair-use policy for games on each plan." };

export default function Terms() {
  return (
    <SiteShell>
      <section className="bg-[#0a0a0a]"><div className="wrap py-16 md:py-24">
        <h1 className="poster max-w-4xl text-[clamp(3.1rem,8vw,6rem)] leading-[0.86] uppercase">Terms</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-dim">Prices are not final. These terms cover how a plan may be used.</p>
        <h2 id="fair-use" className="poster mt-12 text-[clamp(2.4rem,5vw,4rem)] leading-[0.9] uppercase">Fair use</h2>
        <div className="mt-5 max-w-2xl space-y-4 text-lg leading-relaxed text-[#f6f1ea]">
          <p>Each plan includes unlimited games for that athlete or team, subject to fair use.</p>
          <p>Fair use means the account is used for that athlete&apos;s or team&apos;s own games. It is not for reselling clipping, or for processing film that belongs to other programs.</p>
          <p>If an account is used far outside normal use for its plan, Tapd may pause automatic clipping on that account. Uploading and tagging by hand can still continue.</p>
        </div>
      </div></section>
    </SiteShell>
  );
}
