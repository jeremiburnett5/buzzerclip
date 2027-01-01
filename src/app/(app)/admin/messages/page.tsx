import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/forms";
import { ResetLink } from "@/components/reset-link";
import { currentUser } from "@/lib/auth";
import { all } from "@/lib/db";
import { isOwner } from "@/lib/owner";

export const dynamic = "force-dynamic";
export const metadata = { title: "Messages", robots: { index: false, follow: false } };

type Message = { id: string; name: string; email: string; who: string; message: string; source: string; created_at: string };
const when = (utc: string) => new Date(`${utc.replace(" ", "T")}${utc.endsWith("Z") ? "" : "Z"}`).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/New_York" });

/** For the site's owner. Everyone else gets the same page as an address that doesn't exist. */
export default async function Messages() {
  if (!isOwner(await currentUser())) notFound();
  const list = all<Message>("SELECT * FROM contact_messages ORDER BY created_at DESC, rowid DESC LIMIT 500");
  const flagged = all<{ id: string; email: string; plan: string; reviewAt: string }>("SELECT id, email, plan, reviewAt FROM users WHERE reviewAt IS NOT NULL ORDER BY reviewAt DESC LIMIT 100");
  return (
    <div className="mx-auto grid max-w-4xl gap-8">
      <section><h1 className="h1">Messages</h1><p className="mt-1 mb-5 text-dim">From the contact form, newest first. Times are Eastern.</p>
        {!list.length && <p className="panel p-5 text-dim">No messages yet.</p>}
        <ul className="grid gap-3">{list.map((m) => <li key={m.id} className="panel p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1"><p className="min-w-0 break-words"><b className="font-semibold">{m.name}</b> <span className="text-dim capitalize">· {m.who}</span></p><time className="text-sm text-dim tabular-nums" dateTime={m.created_at}>{when(m.created_at)}</time></div>
          <a href={`mailto:${m.email}`} className="inline-flex min-h-11 items-center break-all underline underline-offset-4">{m.email}</a>
          <p className="max-w-prose leading-relaxed break-words whitespace-pre-line">{m.message}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">{m.source === "password" && <ResetLink id={m.id} email={m.email} />}<DeleteButton url={`/api/contact/${m.id}`} what="message" /></div></li>)}</ul></section>
      <section><h2 className="h2">Accounts to look at</h2><p className="mt-1 mb-4 text-dim">These searched far more games in one month than a team usually plays. Nothing was stopped.</p>
        {!flagged.length ? <p className="panel p-5 text-dim">None.</p> : <ul className="panel divide-y divide-line">{flagged.map((u) => <li key={u.id} className="flex flex-wrap justify-between gap-x-6 p-4"><span className="break-all">{u.email}</span><span className="text-dim">{u.plan} plan, {when(u.reviewAt)}</span></li>)}</ul>}</section>
    </div>
  );
}
