/** A white T with a purple play triangle set into its right side. src/app/favicon.ico is drawn from the same shapes. */
export function Mark({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path fill="#fafafa" d="M2 4h28v6.5H15.5V28H8.5V10.5H2z" />
      <path fill="#ff4d1a" d="M18.5 13.5 30 20.75 18.5 28z" />
    </svg>
  );
}

export function Logo() {
  return <span className="inline-flex items-center gap-2"><Mark /><span className="poster text-[1.7rem] leading-none tracking-[0.04em]">TAPD</span></span>;
}
