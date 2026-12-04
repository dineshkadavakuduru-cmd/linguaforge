import { NextResponse } from "next/server";
import { isFirebaseConfigured } from "@/lib/firebase/config";

export const dynamic = "force-dynamic";

/** Non-secret deployment state, used by the setup checklist. */
export function GET() {
  return NextResponse.json({
    ok: true,
    time: new Date().toISOString(),
    authMode: isFirebaseConfigured ? "cloud+guest" : "guest-only",
    llm: Boolean(process.env.OPENROUTER_API_KEY),
    admin: Boolean(
      process.env.FIREBASE_ADMIN_PROJECT_ID &&
        process.env.FIREBASE_ADMIN_CLIENT_EMAIL &&
        process.env.FIREBASE_ADMIN_PRIVATE_KEY,
    ),
    appleAuth: process.env.NEXT_PUBLIC_ENABLE_APPLE_AUTH === "true",
  });
}
