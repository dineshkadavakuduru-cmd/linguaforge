import type { Metadata } from "next";
import ReviewClient from "@/components/review/ReviewClient";

export const metadata: Metadata = {
  title: "Review",
  description: "Skills whose spaced-repetition interval has come due.",
  robots: { index: false, follow: false },
};

export default function ReviewPage() {
  return <ReviewClient />;
}
