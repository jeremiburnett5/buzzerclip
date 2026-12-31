import Link from "next/link";
import { WithAccount } from "./account";
import { DemoNote } from "./demo-note";
import { Logo } from "./logo";
import { OpenApp, RoleProvider } from "./role";

const NAV = [["How It Works", "/#how"], ["Sports", "/sports"], ["Pricing", "/#pricing"], ["About", "/about"]] as const;

/** The top and bottom of every public page. `plain` is for ad pages, which have one thing to click. */
export function SiteShell({ children, plain }: { children: React.ReactNode; plain?: boolean }) {
  return (
    <WithAccount><RoleProvider>
      <DemoNote />
      <header className={`z-20 bg-ink/95 ${plain ? "" : "sticky top-0"}`}>
        <div className="wrap flex h-16 items-center justify-between gap-4">
          <Link href="/" aria-label="Tapd home"><Logo /></Link>
          {plain ? <Link href="/login" className="py-3 text-sm font-semibold text-chalk/75 hover:text-chalk sm:text-base">Sign in</Link>
            : <nav aria-label="Main" className="flex items-center gap-4 text-sm font-semibold sm:gap-7 sm:text-base">
              {NAV.map(([text, href]) => <Link key={href} href={href} className="hidden py-3 whitespace-nowrap text-chalk/75 hover:text-chalk lg:block">{text}</Link>)}
              <OpenApp /></nav>}
        </div>
      </header>
      <main>{children}</main>
      <footer className="border-t border-white/10 bg-ink"><div className="wrap grid gap-6 py-10 text-dim">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4"><Logo />
          {!plain && <nav aria-label="Footer" className="flex flex-wrap gap-x-6 font-medium">{[...NAV, ["FAQ", "/#faq"] as const].map(([text, href]) => <Link key={href} href={href} className="py-2.5 hover:text-chalk">{text}</Link>)}</nav>}</div>
        <p className="font-semibold text-chalk">Every sport. Every athlete. Every level.</p>
        <p className="max-w-3xl text-sm leading-relaxed">Sample players, teams and stats are made up. The people in our photos and sample film are not Tapd users. Photos from Pexels. Sample film from Pexels.</p></div></footer>
    </RoleProvider></WithAccount>
  );
}
