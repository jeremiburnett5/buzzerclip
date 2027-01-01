import { ContactForm } from "@/components/contact-form";
import { SiteShell } from "@/components/site-shell";
import { demo } from "@/lib/env";

export const dynamic = "force-dynamic";
export const metadata = { title: "Contact", description: "Send the Tapd team a message. For parents, coaches and athletes." };

/** Links that open the form for one thing fill in the first line. */
const START: Record<string, string> = { unsubscribe: "Please stop emailing me at this address.", password: "I can't get into my account and need to reset my password.", delete: "Please delete my account and everything in it." };

export default async function Contact({ searchParams }: PageProps<"/contact">) {
  const { about } = await searchParams, why = typeof about === "string" && Object.hasOwn(START, about) ? about : "";
  return (
    <SiteShell>
      <section className="bg-[#0a0a0a]"><div className="wrap grid gap-10 py-12 md:py-20 lg:grid-cols-2 lg:gap-16">
        <div><h1 className="poster text-[clamp(3.1rem,8vw,6rem)] leading-[0.86] uppercase">Talk to us.</h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-dim">Question about your film, your plan or your page? Something not working? Tell us. Parents, coaches and athletes all welcome.</p>
          {why && <p className="mt-4 max-w-lg text-lg leading-relaxed">Use the email address you gave Tapd, so we can find it.</p>}</div>
        {demo() ? <p className="panel self-start p-6 text-lg">This is a view-only demo, so messages can&apos;t be sent here.</p> : <ContactForm about={why} message={START[why] ?? ""} />}
      </div></section>
    </SiteShell>
  );
}
