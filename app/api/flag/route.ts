import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { requireUser, clientIp } from "@/lib/server/auth";
import { readLimitedJson } from "@/lib/server/body";
import { rateLimit } from "@/lib/server/rate-limit";

export const runtime = "nodejs";

/** A learner can flag a bad item. Flags are rate limited and never trusted for content changes. */
export async function POST(request: Request) {
  const identity = await requireUser(request);
  if ("response" in identity) return identity.response;

  const perUser = rateLimit(`flag:${identity.uid}`, { limit: 10, windowMs: 60 * 60 * 1000 });
  const perIp = rateLimit(`flag:ip:${clientIp(request)}`, { limit: 30, windowMs: 60 * 60 * 1000 });
  if (!perUser.ok || !perIp.ok) {
    return NextResponse.json({ error: "Too many reports. Try again later." }, { status: 429 });
  }

  const parsedBody = await readLimitedJson(request);
  if (!parsedBody.ok) {
    return NextResponse.json(
      { error: parsedBody.reason === "too-large" ? "That report is too long." : "Expected a JSON body." },
      { status: parsedBody.reason === "too-large" ? 413 : 400 },
    );
  }
  const body = (parsedBody.value ?? {}) as { exerciseId?: unknown; reason?: unknown };
  const exerciseId = typeof body.exerciseId === "string" ? body.exerciseId.slice(0, 120) : "";
  const reason = typeof body.reason === "string" ? body.reason.slice(0, 300) : "";
  if (!exerciseId) return NextResponse.json({ error: "exerciseId is required." }, { status: 400 });

  const db = getAdminDb();
  if (!db) {
    // Without a service account there is nowhere to persist a flag. Accept it so the
    // learner is not blocked, but be explicit rather than pretending it was stored.
    return NextResponse.json({ flagged: true, stored: false });
  }

  try {
    await db.collection("flags").add({
      exerciseId,
      reason,
      uid: identity.uid,
      createdAt: FieldValue.serverTimestamp(),
    });
    return NextResponse.json({ flagged: true, stored: true });
  } catch {
    return NextResponse.json({ flagged: true, stored: false });
  }
}
