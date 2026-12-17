import { NextResponse } from "next/server";
import { isFirebaseConfigured } from "@/lib/firebase/config";

export const dynamic = "force-dynamic";

/**
 * Non-secret deployment state, used by the setup checklist. Booleans only: no
 * keys, project ids, account emails, or timestamps that reveal host internals.
 */
export function GET() {
  return NextResponse.json({
    ok: true,
    cloudAuth: isFirebaseConfigured,
    admin: Boolean(
      process.env.FIREBASE_ADMIN_PROJECT_ID &&
        process.env.FIREBASE_ADMIN_CLIENT_EMAIL &&
        process.env.FIREBASE_ADMIN_PRIVATE_KEY,
    ),
    llm: Boolean(process.env.OPENROUTER_API_KEY),
    appleAuth: process.env.NEXT_PUBLIC_ENABLE_APPLE_AUTH === "true",
  });
}
