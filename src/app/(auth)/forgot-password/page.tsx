import Link from "next/link";
import { ForgotForm } from "@/components/password-forms";
import { demo } from "@/lib/env";
import { canMail, support } from "@/lib/mail";

export const dynamic = "force-dynamic";
export const metadata = { title: "Forgot password" };

export default function Page() {
  if (canMail() || demo()) return <ForgotForm />;
  const to = support();
  return <div className="panel grid gap-4 p-6 sm:p-8"><h1 className="h1">Forgot your password?</h1>
    <p className="text-dim">{to ? <>Email <a href={`mailto:${to}?subject=${encodeURIComponent("Reset my Tapd password")}`} className="font-semibold break-words text-chalk underline underline-offset-2">{to}</a> from the address on your account, and we&apos;ll help you back in.</> : "Password emails aren't switched on yet. Contact whoever set up Tapd for you."}</p>
    <Link href="/login" className="btn">Back to Sign In</Link></div>;
}
