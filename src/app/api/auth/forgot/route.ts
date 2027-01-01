import { after } from "next/server";
import { findUser, newReset } from "@/lib/auth";
import { demo } from "@/lib/env";
import { fail, str } from "@/lib/http";
import { canMail, mailUrl, sendMail } from "@/lib/mail";

/** Emails a link for choosing a new password. The answer is the same whether or not the account exists. */
export async function POST(req: Request) {
  if (demo()) return fail("This is a view-only demo, so there are no accounts to sign in to.", 403);
  const b = await req.json().catch(() => ({})), email = str(b.email, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Check the email address.");
  if (!canMail()) return fail("We can't email reset links just yet. Send us a message from the Contact page and we'll help you back in.", 503, "setup");
  // After the answer has gone, so how long it takes doesn't give away who has an account.
  after(async () => {
    const user = findUser(email), token = user && newReset(user.id);
    if (!token) return;
    try {
      await sendMail(email, "Reset your Tapd password", `Hi ${user.name},\n\nUse this link to choose a new password. It works once, for the next hour.\n\n${mailUrl()}/reset-password?token=${token}\n\nIf you didn't ask for this, you can ignore this email. Your password hasn't changed.\n\nTapd`);
    } catch (e) { console.error("[mail]", (e as Error).message); }
  });
  return Response.json({ ok: true });
}
