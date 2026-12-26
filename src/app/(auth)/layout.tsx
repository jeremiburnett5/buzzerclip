import Link from "next/link";
import { DemoNote } from "@/components/demo-note";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-dvh flex-col"><DemoNote />
    <header className="wrap flex h-16 items-center"><Link href="/" aria-label="Tapd home"><Logo /></Link></header>
    <main className="mx-auto w-full max-w-md px-4 pt-4 pb-16 sm:pt-12">{children}</main></div>;
}
