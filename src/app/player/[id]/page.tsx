import { notFound, redirect } from "next/navigation";
import { one } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Links shared before player pages had readable addresses. */
export default async function OldPlayerLink({ params, searchParams }: PageProps<"/player/[id]">) {
  const p = one<{ slug: string }>("SELECT slug FROM players WHERE id=?", (await params).id);
  if (!p) notFound();
  redirect(`/p/${p.slug}${"preview" in (await searchParams) ? "?preview=1" : ""}`);
}
