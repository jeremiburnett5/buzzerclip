import Link from "next/link";
import { ForgotForm } from "@/components/password-forms";
import { demo } from "@/lib/env";
import { canMail } from "@/lib/mail";

export const dynamic = "force-dynamic";
export const metadata = { title: "Forgot password" };

export default function Page() {
  if (canMail() || demo()) return <ForgotForm />;
  return <div className="panel grid gap-4 p-6 sm:p-8"><h1 className="h1">Forgot your password?</h1>
    <p className="text-dim">No problem. We can&apos;t email reset links just yet, so send us a quick message with the email on your account and we&apos;ll help you back in.</p>
    <Link href="/contact?about=password" className="btn btn-go">Get Help Signing In</Link>
    <Link href="/login" className="btn">Back to Sign In</Link></div>;
}
