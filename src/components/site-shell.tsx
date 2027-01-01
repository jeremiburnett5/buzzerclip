import Link from "next/link";
import { WithAccount } from "./account";
import { DemoNote } from "./demo-note";
import { Logo } from "./logo";
import { RoleProvider } from "./role";
import { SiteNav } from "./site-nav";

const NAV = [["How It Works", "/how-it-works"], ["Sports", "/sports"], ["Pricing", "/pricing"], ["About", "/about"], ["Parents", "/parents"], ["Coaches", "/coaches"], ["FAQ", "/#faq"]] as const;

export function SiteShell({ children, plain }: { children: React.ReactNode; plain?: boolean }) {
  return (
    <WithAccount><RoleProvider>
      <div className="site min-h-dvh">
        <DemoNote />
        <header className={`relative z-20 ${plain ? "" : "sticky top-0"}`}>
          <div className="wrap flex h-[4.25rem] items-center justify-between gap-4">
            <Link href="/" aria-label="Tapd home"><Logo /></Link>
            <SiteNav plain={plain} />
          </div>
        </header>
        <main>{children}</main>
        <footer className="bg-[#0a0a0a] text-[#f6f1ea]">
          <div className="wrap grid gap-8 py-14">
            <p className="poster max-w-4xl text-[clamp(2.8rem,8vw,6rem)] leading-[0.88] uppercase">Every athlete deserves to be seen.</p>
            <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
              <Logo />
              {!plain && <nav aria-label="Footer" className="flex flex-wrap gap-x-6 font-medium">{NAV.map(([text, href]) => <Link key={href} href={href} className="py-2.5 text-chalk/75 hover:text-chalk">{text}</Link>)}</nav>}
            </div>
            <p className="max-w-3xl text-sm leading-relaxed text-[#c9bfb4]">Sample players, teams and stats are made up. The people in our photos are models, not Tapd users. Photos from Pexels. <Link href="/terms" className="font-semibold text-chalk underline underline-offset-4">Terms</Link></p>
          </div>
        </footer>
      </div>
    </RoleProvider></WithAccount>
  );
}
