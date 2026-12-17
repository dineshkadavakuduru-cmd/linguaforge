import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { createInitialState } from "@/lib/learner/state";
import { learnerDocPayload } from "@/lib/learner/payload";

/**
 * Runs against the Firestore emulator (`npm run test:rules`), which is the only
 * way to prove the rules do what the static test in tests/rules.test.ts says
 * they say. The file skips itself when no emulator host is set, so `npm test`
 * still works offline; `test:rules` is the gate that actually runs it.
 *
 * The F1 case writes through `learnerDocPayload`, the same builder the client
 * uses in LearnerProvider, so the uid field is proven by a real write rather
 * than by reading firestore.rules.
 */
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;
const [host, port] = (emulatorHost ?? "127.0.0.1:8080").split(":");

const rules = readFileSync(path.join(process.cwd(), "firestore.rules"), "utf8");

const suite = emulatorHost ? describe : describe.skip;

let env: RulesTestEnvironment;

beforeAll(async () => {
  if (!emulatorHost) return;
  env = await initializeTestEnvironment({
    projectId: process.env.GCLOUD_PROJECT ?? "demo-linguaforge",
    firestore: { rules, host, port: Number(port) },
  });
});

afterEach(async () => {
  if (!emulatorHost) return;
  await env.clearFirestore();
});

afterAll(async () => {
  if (!emulatorHost) return;
  await env.cleanup();
});

function dbFor(uid?: string) {
  return uid ? env.authenticatedContext(uid).firestore() : env.unauthenticatedContext().firestore();
}

async function seed(uid: string, data: Record<string, unknown>) {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "users", uid), data);
  });
}

suite("users/{uid} — owner-only learner document", () => {
  it("lets an owner write the payload the app actually sends", async () => {
    const uid = "learner-1";
    const learner = createInitialState(new Date("2026-12-10T09:00:00Z"));
    await assertSucceeds(
      setDoc(
        doc(dbFor(uid), "users", uid),
        { ...learnerDocPayload(uid, learner), updatedAt: serverTimestamp() },
        { merge: true },
      ),
    );
  });

  it("lets an owner read the document back", async () => {
    const uid = "learner-2";
    await seed(uid, { ...learnerDocPayload(uid, createInitialState()), updatedAt: new Date() });
    const snapshot = await assertSucceeds(getDoc(doc(dbFor(uid), "users", uid)));
    expect(snapshot.data()?.uid).toBe(uid);
  });

  it("denies reading someone else's document", async () => {
    const owner = "learner-3";
    await seed(owner, { ...learnerDocPayload(owner, createInitialState()) });
    await assertFails(getDoc(doc(dbFor("intruder"), "users", owner)));
  });

  it("denies writing someone else's document", async () => {
    const owner = "learner-4";
    const payload = { ...learnerDocPayload(owner, createInitialState()) };
    await assertFails(setDoc(doc(dbFor("intruder"), "users", owner), payload));
  });

  it("denies an unauthenticated read and write", async () => {
    const uid = "learner-5";
    await seed(uid, { ...learnerDocPayload(uid, createInitialState()) });
    await assertFails(getDoc(doc(dbFor(), "users", uid)));
    await assertFails(setDoc(doc(dbFor(), "users", uid), learnerDocPayload(uid, createInitialState())));
  });

  it("denies a create that omits the uid field (F1)", async () => {
    const uid = "learner-6";
    await assertFails(setDoc(doc(dbFor(uid), "users", uid), { learner: createInitialState() }));
  });

  it("denies a write whose uid field names a different user", async () => {
    const uid = "learner-7";
    await assertFails(
      setDoc(doc(dbFor(uid), "users", uid), {
        learner: createInitialState(),
        uid: "someone-else",
      }),
    );
  });

  it("denies an update that would drop the uid field", async () => {
    const uid = "learner-8";
    await seed(uid, { ...learnerDocPayload(uid, createInitialState()) });
    await assertFails(setDoc(doc(dbFor(uid), "users", uid), { learner: createInitialState() }));
  });

  it("denies a learner value that is not an object", async () => {
    const uid = "learner-9";
    await assertFails(setDoc(doc(dbFor(uid), "users", uid), { learner: "just a string", uid }));
  });

  it("denies extra top-level fields, so the document stays the shape the app reads", async () => {
    const uid = "learner-10";
    await assertFails(
      setDoc(doc(dbFor(uid), "users", uid), { ...learnerDocPayload(uid, createInitialState()), notes: "x" }),
    );
  });

  it("accepts a 600 kB learner, because rules cannot meter bytes", async () => {
    const uid = "learner-11";
    // Documented boundary, not a happy path: Firestore rules expose no byte
    // count (`request.resource.size` is Storage-only), so the real ceiling is
    // the 1 MiB per-document limit. The emulator does not enforce that limit,
    // so it cannot be proven here — see docs/SECURITY-REVIEW.md.
    await assertSucceeds(
      setDoc(doc(dbFor(uid), "users", uid), {
        ...learnerDocPayload(uid, createInitialState()),
        updatedAt: new Date(),
        learner: { padding: "x".repeat(600 * 1024) },
      }),
    );
  });

  it("gives an anonymous sign-in the same owner-only scope as any other uid", async () => {
    const anonymous = "anon-1";
    const other = "anon-2";
    // A Firebase anonymous user is only a uid; nothing in the rules treats it
    // differently, so this pins that it cannot reach another user's record.
    await assertSucceeds(
      setDoc(doc(dbFor(anonymous), "users", anonymous), {
        ...learnerDocPayload(anonymous, createInitialState()),
        updatedAt: serverTimestamp(),
      }),
    );
    await seed(other, { ...learnerDocPayload(other, createInitialState()) });
    await assertFails(getDoc(doc(dbFor(anonymous), "users", other)));
    await assertFails(setDoc(doc(dbFor(anonymous), "users", other), learnerDocPayload(other, createInitialState())));
  });

  it("still lets the owner delete their own document", async () => {
    const uid = "learner-12";
    await seed(uid, { ...learnerDocPayload(uid, createInitialState()) });
    const { deleteDoc } = await import("firebase/firestore");
    await assertSucceeds(deleteDoc(doc(dbFor(uid), "users", uid)));
  });
});

suite("curriculum and flags", () => {
  it("lets anyone read curriculum documents", async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "languageConfigs", "es"), { name: "Spanish" });
    });
    const snapshot = await assertSucceeds(getDoc(doc(dbFor(), "languageConfigs", "es")));
    expect(snapshot.data()?.name).toBe("Spanish");
  });

  it("denies every client write to curriculum documents", async () => {
    const db = dbFor("learner-13");
    await assertFails(setDoc(doc(db, "languageConfigs", "es"), { name: "Spanish" }));
    await assertFails(setDoc(doc(db, "skillGraph", "u01"), { x: 1 }));
    await assertFails(setDoc(doc(db, "configs", "x"), { x: 1 }));
  });

  it("requires a sign-in to read exercises, and never allows a client write", async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "exercises", "es-1"), { prompt: "hola" });
    });
    await assertFails(getDoc(doc(dbFor(), "exercises", "es-1")));
    await assertSucceeds(getDoc(doc(dbFor("learner-14"), "exercises", "es-1")));
    await assertFails(setDoc(doc(dbFor("learner-14"), "exercises", "es-2"), { prompt: "hola" }));
  });

  it("denies direct client writes to flags, even for a signed-in owner", async () => {
    const db = dbFor("learner-15");
    await assertFails(setDoc(doc(db, "flags", "flag-1"), { uid: "learner-15", reason: "typo" }));
    await assertFails(getDoc(doc(db, "flags", "flag-1")));
  });
});
