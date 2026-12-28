import { CodeForm } from "@/components/ambassadors";
import { listing } from "@/lib/access";
import { all } from "@/lib/db";
import type { PromoCode } from "@/lib/promo";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ambassador codes" };

export default async function Ambassadors() {
  const { user, where, owner } = await listing("/ambassadors");
  const codes = all<PromoCode & { uses: number; years: number; last: string | null }>(`SELECT c.*, count(r.id) uses, count(DISTINCT CASE WHEN r.plan='athlete' AND r.yearly=1 THEN r.userId END) years, max(r.createdAt) last
    FROM promo_codes c LEFT JOIN ambassador_referrals r ON r.code=c.code WHERE c.userId IS ? GROUP BY c.code ORDER BY uses DESC, c.created_at DESC`, user?.id ?? null);
  const players = all<{ id: string; name: string; jersey: string }>(`SELECT p.id, p.name, p.jersey FROM players p JOIN teams t ON t.id=p.team_id WHERE ${where} ORDER BY p.name`, owner);
  return (
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section>
        <h1 className="h1">Ambassador codes</h1>
        <p className="mt-3 mb-8 max-w-prose text-dim">Each code drops the First-Game Pass from $9 to $7. A use is counted when someone pays with it. Annual upgrades are the people who bought a full year of All-Season. Refunded purchases don&apos;t count.</p>
        {codes.length ? <div className="panel overflow-x-auto"><table className="w-full text-left">
          <thead><tr className="border-b border-line text-sm text-dim">{["Code", "Player", "Last used", "Uses", "Annual upgrades"].map((h, i) => <th key={h} className={`px-4 py-3 font-medium ${i === 2 ? "hidden sm:table-cell" : ""} ${i > 2 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">{codes.map((c) => <tr key={c.code}><td className="num px-4 py-3 text-xl">{c.code}</td><td className="px-4">{c.owner}</td>
            <td className="hidden px-4 text-dim tabular-nums sm:table-cell">{c.last?.slice(0, 10) ?? "Not yet"}</td><td className="stat px-4 text-right text-2xl">{c.uses}</td><td className="stat px-4 text-right text-2xl">{c.years}</td></tr>)}</tbody></table></div>
          : <p className="text-dim">No codes yet. Make one for a player to share.</p>}
      </section>
      <CodeForm players={players} />
    </div>
  );
}
