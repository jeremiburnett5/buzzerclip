import Link from "next/link";
import { DemoNote } from "@/components/demo-note";
import { LegalLinks } from "@/components/legal-links";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <div className="site flex min-h-dvh flex-col"><DemoNote />
    <header><div className="wrap flex h-[4.25rem] items-center"><Link href="/" aria-label="Tapd home" className="inline-flex min-h-11 items-center"><Logo /></Link></div></header>
    <main className="mx-auto w-full max-w-md flex-1 px-4 pt-6 pb-16 sm:pt-12">{children}</main>
    <footer className="border-t border-line"><div className="wrap flex flex-wrap gap-x-6 py-2 text-sm text-dim"><LegalLinks /></div></footer></div>;
}
