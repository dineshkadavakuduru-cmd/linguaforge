import { NextResponse } from "next/server";
import { getAdminAuth } from "@/lib/firebase/admin";

export function bearerToken(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

/**
 * Verify a Firebase ID token before doing any privileged work. Returns the uid,
 * or a response the caller should return unchanged.
 */
export async function requireUser(
  request: Request,
): Promise<{ uid: string } | { response: NextResponse }> {
  const token = bearerToken(request);
  if (!token) {
    return {
      response: NextResponse.json(
        { error: "Sign in to use this feature." },
        { status: 401 },
      ),
    };
  }
  const auth = getAdminAuth();
  if (!auth) {
    return {
      response: NextResponse.json(
        { error: "Cloud authentication is not configured on this deployment." },
        { status: 503 },
      ),
    };
  }
  try {
    const decoded = await auth.verifyIdToken(token);
    return { uid: decoded.uid };
  } catch {
    return {
      response: NextResponse.json(
        { error: "Your session is no longer valid. Sign in again." },
        { status: 401 },
      ),
    };
  }
}

export function clientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}
