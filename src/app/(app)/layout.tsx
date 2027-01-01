import Link from "next/link";
import { Suspense } from "react";
import { WithAccount } from "@/components/account";
import { AppNav } from "@/components/app-nav";
import { DemoNote } from "@/components/demo-note";
import { LegalLinks } from "@/components/legal-links";
import { Mark } from "@/components/logo";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (<WithAccount>
    <div className="group/app flex min-h-dvh flex-col max-md:has-data-bottom-bar:pb-16">
      <DemoNote />
      <header className="border-b border-line bg-ink">
        <div className="mx-auto flex h-14 max-w-[1440px] group-has-data-studio/app:max-w-[1800px] items-center gap-4 px-4 sm:gap-8 sm:px-6">
          <Link href="/" aria-label="Tapd home" className="flex min-h-11 shrink-0 items-center gap-2"><Mark /><span className="hidden text-xl leading-none font-bold tracking-[-0.02em] sm:block">TAPD</span></Link>
          <Suspense><AppNav /></Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1440px] group-has-data-studio/app:max-w-[1800px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:group-has-data-studio/app:py-4">{children}</main>
      <footer className="border-t border-line text-sm text-dim">
        <div className="mx-auto flex max-w-[1440px] group-has-data-studio/app:max-w-[1800px] flex-wrap gap-x-6 px-4 py-3 sm:px-6">
          <Link href="/" className="inline-flex min-h-11 min-w-11 items-center hover:text-chalk">Home</Link>
          <Link href="/ambassadors" className="inline-flex min-h-11 items-center hover:text-chalk">Ambassador codes</Link><LegalLinks /></div>
      </footer>
    </div>
  </WithAccount>);
}
