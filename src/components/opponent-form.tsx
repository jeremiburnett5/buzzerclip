"use client";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { Err, Field, useSubmit } from "./forms";

/** Adds a team to scout without uploading a game, for albums made by hand. */
export function OpponentForm() {
  const { busy, error, go } = useSubmit(), router = useRouter();
  return (
    <form className="panel grid gap-4 p-5" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); go(async () => {
      const { id } = await api<{ id: string }>("/api/opponents", "POST", { name: f.get("name"), color: f.get("color") }); router.push(`/scouting/${id}`); }); }}>
      <h2 className="h2">Add an opponent</h2>
      <Field label="Team name" name="name" required maxLength={60} />
      <Field label="Jersey color (optional)" name="color" maxLength={24} />
      <Err>{error}</Err>
      <button className="btn" disabled={busy}>Add Opponent</button>
    </form>
  );
}
