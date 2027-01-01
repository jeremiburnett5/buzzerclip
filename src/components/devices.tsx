/** Phone and laptop frames for real Tapd screens. */
export function Phone({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`phone ${className}`}><div className="phone-bar" aria-hidden /><div className="phone-screen">{children}</div></div>;
}

export function Laptop({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return (
    <figure className={`laptop ${className}`}>
      <div className="laptop-screen">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} loading="lazy" className="h-auto w-full" />
      </div>
      <div className="laptop-base" aria-hidden />
    </figure>
  );
}

export function Shot({ src, alt, width, height, className = "" }: { src: string; alt: string; width: number; height: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} width={width} height={height} loading="lazy" className={`h-auto w-full ${className}`} />
  );
}
