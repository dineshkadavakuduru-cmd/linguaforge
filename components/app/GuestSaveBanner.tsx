"use client";

import Link from "next/link";
import { CloudOff, X } from "lucide-react";
import { useEffect, useState } from "react";

export function GuestSaveBanner({
  storageKey = "linguaforge.guestBanner.dismissed",
  streak = 0,
}: {
  storageKey?: string;
  streak?: number;
}) {
  const [dismissed, setDismissed] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(storageKey) === "1");
    } catch {
      setDismissed(false);
    }
    setChecked(true);
  }, [storageKey]);

  if (!checked || dismissed) return null;

  return (
    <aside className="mb-6 flex items-start gap-3 rounded-md bg-forest-soft px-4 py-3 text-sm leading-6 text-ink" aria-label="Guest progress notice">
      <CloudOff className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
      <p className="flex-1">
        {streak >= 2 ? `You have practised ${streak} days in a row. ` : ""}
        You&apos;re learning as a guest on this device.{" "}
        <Link href="/upgrade" className="font-bold underline decoration-1 underline-offset-2 hover:text-accent-strong">
          Save your progress
        </Link>{" "}
        so it survives a cleared browser.
      </p>
      <button
        type="button"
        onClick={() => {
          try {
            window.localStorage.setItem(storageKey, "1");
          } catch {
            /* ignore */
          }
          setDismissed(true);
        }}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-sm text-muted hover:bg-surface hover:text-ink"
        aria-label="Dismiss guest notice"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </aside>
  );
}
