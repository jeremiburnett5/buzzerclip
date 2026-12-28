import "server-only";

const get = (name: string) => process.env[name]?.trim() || null;
/** Where people can write for help. Shown when the app can't send email itself. */
export const support = () => get("SUPPORT_EMAIL");

/** The address links in emails start with. Never taken from the request, since whoever sends it could make the link lead to their own site. */
const NAME = "NEXT_PUBLIC_APP_URL";
export const mailUrl = () => get(NAME)?.replace(/\/+$/, "") ?? null;
export const canMail = () => !!(get("RESEND_API_KEY") && get("RESEND_FROM_EMAIL") && mailUrl());

/** Sends a plain email through Resend. RESEND_API_BASE is only for tests, which use a stand-in. */
export async function sendMail(to: string, subject: string, text: string) {
  const r = await fetch(`${get("RESEND_API_BASE") ?? "https://api.resend.com"}/emails`, {
    method: "POST", signal: AbortSignal.timeout(15_000), headers: { Authorization: `Bearer ${get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: get("RESEND_FROM_EMAIL"), to: [to], subject, text }),
  });
  if (!r.ok) throw new Error(`Resend answered ${r.status}: ${(await r.text()).slice(0, 300)}`);
}
