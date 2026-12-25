import Link from "next/link";
import { Logo } from "@/components/logo";

const LINKS = [["/dashboard", "Film Room"], ["/athlete", "Athletes"], ["/ambassadors", "Codes"]];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:justify-start sm:gap-10 sm:px-6">
          <Link href="/" aria-label="Tapd home"><Logo /></Link>
          <nav className="flex h-full items-center gap-4 text-sm font-semibold sm:gap-6 sm:text-base">
            {LINKS.map(([href, label]) => <Link key={href} href={href} className="flex h-full items-center text-dim hover:text-chalk">{label}</Link>)}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">{children}</main>
    </>
  );
}
