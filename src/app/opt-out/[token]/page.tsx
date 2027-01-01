import { LegalLinks } from "@/components/legal-links";
import { markOptOut } from "@/lib/send";

export const dynamic = "force-dynamic";
export const metadata = { title: "Opt out", robots: { index: false, follow: false } };

export default async function OptOut({ params }: PageProps<"/opt-out/[token]">) {
  const { token } = await params, ok = markOptOut(token);
  return (
    <main className="mx-auto max-w-lg px-5 py-16">
      <h1 className="text-3xl font-bold">{ok ? "You're opted out." : "That link didn't work."}</h1>
      <p className="mt-4 text-lg text-dim">{ok ? "This athlete won't send you more notes from Tapd." : "Ask the athlete to stop, or reply to their email and say so."}</p>
      <footer className="mt-12 flex flex-wrap gap-x-6 border-t border-line pt-3 text-sm text-dim"><LegalLinks /></footer>
    </main>
  );
}
