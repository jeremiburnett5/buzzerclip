/** Headed sections of plain text, for Privacy and Terms. */
export const Prose = ({ sections }: { sections: readonly (readonly [id: string, title: string, body: React.ReactNode])[] }) => sections.map(([id, title, body]) =>
  <section key={id} id={id} className="scroll-mt-24"><h2 className="poster mt-12 text-[clamp(2.2rem,4vw,3.2rem)] leading-[0.92] uppercase">{title}</h2>
    <div className="mt-4 max-w-2xl space-y-4 text-lg leading-relaxed text-[#f6f1ea] [&_a]:font-semibold [&_a]:underline [&_a]:underline-offset-4 [&_ul]:grid [&_ul]:list-disc [&_ul]:gap-2 [&_ul]:pl-5">{body}</div></section>);
