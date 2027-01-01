import Link from "next/link";
import { Logo } from "@/components/logo";
import { LegalLinks } from "@/components/legal-links";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="site flex min-h-dvh flex-col">
      <header><div className="wrap flex h-[4.25rem] items-center"><Link href="/" aria-label="Tapd home" className="inline-flex min-h-11 items-center"><Logo /></Link></div></header>
      <main className="wrap flex-1 py-16 md:py-24">
        <h1 className="poster text-[clamp(3.2rem,10vw,8rem)] leading-[0.86] uppercase">This page isn&apos;t here.</h1>
        <p className="mt-5 text-xl leading-relaxed">See a <Link href="/sample?preview=1" prefetch={false} className="inline-block py-1.5 font-semibold underline underline-offset-4">sample reel</Link> or go back to the <Link href="/" className="inline-block py-1.5 font-semibold underline underline-offset-4">homepage</Link>.</p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row"><Link href="/sample?preview=1" prefetch={false} className="btn btn-go btn-lg">See a Sample Reel</Link><Link href="/" className="btn btn-lg">Go to the Homepage</Link></div>
      </main>
      <footer className="border-t border-line"><div className="wrap flex flex-wrap gap-x-6 py-2 text-sm text-dim"><LegalLinks /></div></footer>
    </div>
  );
}
