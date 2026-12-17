import Link from "next/link";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={cn("h-9 w-9", className)}>
      <rect width="40" height="40" rx="9" fill="var(--ink)" />
      <path d="M12 10v18h15" fill="none" stroke="var(--bg)" strokeWidth="3.4" strokeLinecap="square" />
      <path d="M25.5 12.5l7 7M32.5 12.5l-7 7" stroke="var(--accent)" strokeWidth="2.6" strokeLinecap="square" />
    </svg>
  );
}

export function Wordmark({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 text-ink" aria-label="LinguaForge home">
      <BrandMark />
      <span className={cn("font-display text-xl font-semibold tracking-tight", compact && "sr-only")}>LinguaForge</span>
    </Link>
  );
}

/** Official Google "G" mark. */
export function GoogleMark({ className = "h-[18px] w-[18px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={className}>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export function AppleMark({ className = "h-[18px] w-[18px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M16.36 12.78c.02 2.5 2.19 3.33 2.22 3.34-.02.06-.35 1.2-1.16 2.38-.7 1.03-1.43 2.06-2.58 2.08-1.13.02-1.5-.67-2.79-.67-1.3 0-1.7.65-2.78.69-1.11.04-1.96-1.11-2.67-2.13-1.45-2.1-2.56-5.94-1.07-8.53.74-1.29 2.06-2.1 3.49-2.12 1.09-.02 2.12.73 2.79.73.66 0 1.91-.9 3.22-.77.55.02 2.09.2 3.08 1.52-.08.05-1.84 1.07-1.82 3.2M14.2 5.1c.58-.7.97-1.68.86-2.66-.84.03-1.86.56-2.46 1.26-.54.62-1.01 1.62-.88 2.57.94.07 1.9-.47 2.48-1.17" />
    </svg>
  );
}
