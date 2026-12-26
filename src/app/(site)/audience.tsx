"use client";
import { useState } from "react";
import { Slide } from "@/components/motion";
import { Arrow } from "@/components/icons";

const audiences = [
  {
    label: "For Players & Parents",
    headline: "Your coach doesn't have to buy anything. Upload your own film tonight.",
    steps: ["Upload Hudl or iPhone film", "Tap your plays (auto-clips 16:9 + 9:16)", "Publish your page & email matched coaches"],
    punch: "Skip the team subscription. Tapd lets any player start tonight for $9.",
  },
  {
    label: "For Coaches & Teams",
    headline: "Nearly half the price of Hudl. Zero sales calls. Zero retraining.",
    steps: ["Upload game film or record live on the sideline", "Tag with keys 1–9 by jersey", "Every player gets their own reel automatically"],
    punch: "Full team film room for $799/yr instead of $1,500–$4,000/yr for Hudl high school plans. No sales form required.",
  },
];

export function Audience() {
  const [selected, select] = useState(0);
  return <section id="how" className="band pad">
    <div className="tabs" role="tablist" aria-label="How Tapd works">
      {audiences.map(({label}, i) => <button key={label} id={`role-${i}`} role="tab"
        aria-selected={i === selected} aria-controls={`steps-${i}`} tabIndex={i === selected ? 0 : -1}
        onClick={() => select(i)} onKeyDown={e => {
          if (!["ArrowLeft","ArrowRight","Home","End"].includes(e.key)) return;
          e.preventDefault();
          const next = e.key === "Home" ? 0 : e.key === "End" ? 1 : 1-i;
          select(next);
          document.getElementById(`role-${next}`)?.focus();
        }}>
        {i === selected && <Slide group="tapd-audience" className="rounded-md bg-accent"/>}{label}
      </button>)}
    </div>
    {audiences.map((a,i) => <div key={a.label} role="tabpanel" id={`steps-${i}`} aria-labelledby={`role-${i}`} hidden={i!==selected} tabIndex={0}>
      <h2 className="text-4xl sm:text-5xl">{a.headline}</h2>
      <ol>{a.steps.map((step,j) => <li key={step}><b>0{j+1}</b>{step}{j<2 && <Arrow/>}</li>)}</ol>
      <p>{a.punch}</p>
    </div>)}
  </section>;
}
