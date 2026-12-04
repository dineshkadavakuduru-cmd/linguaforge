import Link from "next/link";
import { Wordmark } from "@/components/brand/Brand";

export default function NotFound() {
  return (
    <main id="main" tabIndex={-1} className="grid min-h-dvh place-items-center bg-canvas px-4">
      <div className="max-w-md text-center">
        <div className="flex justify-center"><Wordmark /></div>
        <p className="mt-8 font-display text-7xl font-semibold text-accent">404</p>
        <h1 className="mt-2 font-display text-3xl font-semibold">This page is not a sentence</h1>
        <p className="mt-2 text-[15px] leading-7 text-muted">
          The address does not match a route. Your progress has not gone anywhere.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/" className="btn btn-primary">Home</Link>
          <Link href="/dashboard" className="btn btn-quiet border border-line">Today</Link>
        </div>
      </div>
    </main>
  );
}
