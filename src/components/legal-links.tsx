import Link from "next/link";

const LEGAL = [["Privacy", "/privacy"], ["Terms", "/terms"], ["Contact", "/contact"]] as const;

/** In every footer. */
export const LegalLinks = () => LEGAL.map(([text, href]) => <Link key={href} href={href} className="inline-flex min-h-11 min-w-11 items-center hover:text-chalk">{text}</Link>);
