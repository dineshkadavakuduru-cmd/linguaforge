import type { Metadata } from "next";
import UpgradeClient from "./UpgradeClient";

export const metadata: Metadata = {
  title: "Save your progress",
  description: "Link an account to keep your guest progress across devices.",
  robots: { index: false, follow: false },
};

export default function UpgradePage() {
  return <UpgradeClient />;
}
