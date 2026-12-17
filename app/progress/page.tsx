import type { Metadata } from "next";
import { ProgressClient } from "@/components/progress/ProgressClient";

export const metadata: Metadata = {
  title: "Progress",
  description: "Words learned, review accuracy, streak calendar and time spent. Local only.",
  robots: { index: false, follow: false },
};

export default function ProgressPage() {
  return <ProgressClient />;
}
