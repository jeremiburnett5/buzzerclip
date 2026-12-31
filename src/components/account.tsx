import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { everPaid } from "@/lib/billing";
import { demo } from "@/lib/env";
import { canMail } from "@/lib/mail";
import { unlimited } from "@/lib/plans";
import { AccountProvider } from "./account-ui";

/** Tells everything inside who is signed in and what their plan covers. */
export async function WithAccount({ children }: { children: React.ReactNode }) {
  const u = await currentUser();
  return <AccountProvider demo={demo()} mails={canMail()} live={!u || everPaid(u.id)}
    user={u && { name: u.name, email: u.email, role: u.role, plan: u.plan, unlimited: unlimited(u), code: u.referredByCode ?? "" }}>{children}</AccountProvider>;
}

export function SampleNote() {
  return <p className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-lg bg-panel px-4 py-3 text-sm text-dim">
    <span>This is the sample team. The players are made up, and nothing here can be changed. Sample film from Pexels.</span><Link href="/athlete?new" className="font-semibold text-chalk underline underline-offset-2">Start with your own film</Link></p>;
}
