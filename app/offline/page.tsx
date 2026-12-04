import Link from "next/link";
import { WifiOff } from "lucide-react";
import { Wordmark } from "@/components/brand/Brand";

export const metadata = {
  title: "Offline",
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <main id="main" tabIndex={-1} className="grid min-h-dvh place-items-center bg-canvas px-4">
      <div className="max-w-md text-center">
        <div className="flex justify-center"><Wordmark /></div>
        <span className="mx-auto mt-8 grid h-12 w-12 place-items-center rounded-full bg-elevated">
          <WifiOff className="h-5 w-5 text-muted" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-display text-3xl font-semibold">You are offline</h1>
        <p className="mt-2 text-[15px] leading-7 text-muted">
          Lessons you have opened online are cached on this device and still work. This page has
          not been opened here yet, so it needs one visit with a connection.
        </p>
        <Link href="/dashboard" className="btn btn-primary mt-6">Try today&apos;s lesson</Link>
      </div>
    </main>
  );
}
