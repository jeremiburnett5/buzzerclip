"use client";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Arrow } from "@/components/icons";
import { Slide } from "@/components/motion";

const shots = [
  ["hero-dunk","A player hanging from the rim after a dunk","Finish"],
  ["game-action","A two-handed dunk over two defenders","Poster dunk"],
  ["social-action","A player dribbling in front of a crowd","Ball handling"],
];
export function Gallery(){
  const [n,set] = useState(0);
  const still = useReducedMotion();
  const [name,alt,tag] = shots[n];
  return <div className="gallery" role="group" aria-label="Basketball photo gallery">
    <div className="shot">
      <motion.img key={name} src={`/images/${name}.jpg`} alt={alt} fetchPriority="high"
        initial={false} animate={{scale:still?1:[1.045,1],opacity:still?1:[0.55,1]}} transition={{duration:0.55,ease:[0.2,0.8,0.2,1]}}/>
      <div className="callout" aria-live="polite"><span>{tag}</span></div>
    </div>
    <div className="rail">
      <span>0{n+1}</span>
      <div>{shots.map(([key,,label],i)=><button type="button" key={key} aria-pressed={n===i} aria-label={label} onClick={()=>set(i)}>{n===i&&<Slide group="photo-index" className="active"/>}</button>)}</div>
      <span>03</span>
      <button type="button" aria-label="Previous photo" onClick={()=>set((n+2)%3)}><Arrow/></button>
      <button type="button" aria-label="Next photo" onClick={()=>set((n+1)%3)}><Arrow/></button>
    </div>
  </div>;
}
