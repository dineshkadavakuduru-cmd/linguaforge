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
          Lessons and review work offline once the app has loaded. This page has not been cached yet,
          so reconnect once and it will be available next time.
        </p>
        <Link href="/dashboard" className="btn btn-primary mt-6">Try today&apos;s lesson</Link>
      </div>
    </main>
  );
}
