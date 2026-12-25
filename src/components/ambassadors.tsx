"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { Err, Field, useSubmit } from "./forms";

export function CodeForm({ players }: { players: { id: string; name: string; jersey: string }[] }) {
  const router = useRouter();
  const { busy, error, go } = useSubmit();
  const [player, setPlayer] = useState("");
  return (
    <form className="panel grid gap-4 p-5" onSubmit={(e) => {
      e.preventDefault();
      const f = e.currentTarget, b = Object.fromEntries(new FormData(f));
      go(async () => { await api("/api/codes", "POST", b); f.reset(); setPlayer(""); router.refresh(); });
    }}>
      <h2 className="h2">New code</h2>
      <Field label="Code" name="code" required minLength={3} maxLength={16} pattern="[A-Za-z0-9]+" title="Letters and numbers only" autoComplete="off" placeholder="HILL3" style={{ textTransform: "uppercase" }} />
      <label><span className="label">Player</span><select name="player_id" className="field" value={player} onChange={(e) => setPlayer(e.target.value)}>
        <option value="">Someone else</option>{players.map((p) => <option key={p.id} value={p.id}>{p.name}, #{p.jersey}</option>)}</select></label>
      {!player && <Field label="Name" name="owner" required maxLength={60} />}
      <Err>{error}</Err>
      <button className="btn btn-go" disabled={busy}>Create code</button>
    </form>
  );
}
