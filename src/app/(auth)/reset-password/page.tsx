import Link from "next/link";
import { ResetForm } from "@/components/password-forms";
import { resetFor } from "@/lib/auth";

export const dynamic = "force-dynamic";
// The address holds the token, so it isn't passed on to other pages.
export const metadata = { title: "Choose a new password", referrer: "no-referrer" as const };

export default async function Page({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;
  if (typeof token === "string" && resetFor(token)) return <ResetForm token={token} />;
  return <div className="panel grid gap-4 p-6 sm:p-8"><h1 className="h1">This link has expired</h1>
    <p className="text-dim">Links work once, for one hour. Ask for a new one and use the latest email.</p>
    <Link href="/forgot-password" className="btn btn-go">Send a New Link</Link></div>;
}
