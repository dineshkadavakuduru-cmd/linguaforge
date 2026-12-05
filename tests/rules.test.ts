import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guard tests for the security rules.
 *
 * These are intentionally static: they catch a future edit that loosens the rules
 * (the common regression), without requiring a Firestore emulator in CI. The
 * emulator suite remains the deeper check documented in docs/SECURITY.md.
 */
const rules = readFileSync(path.join(process.cwd(), "firestore.rules"), "utf8");

describe("firestore rules", () => {
  it("scopes the user document to its owner", () => {
    expect(rules).toMatch(/match \/users\/\{uid\}/);
    expect(rules).toMatch(/allow read, delete: if owner\(uid\)/);
    expect(rules).toMatch(/request\.auth\.uid == uid/);
  });

  it("never allows public writes to curriculum documents", () => {
    expect(rules).not.toMatch(/allow (read, )?write: if true/);
    expect(rules).not.toMatch(/allow write: if signedIn\(\)/);
  });

  it("requires flags to go through the rate-limited server route", () => {
    expect(rules).toMatch(/match \/flags\/\{flagId\}/);
    expect(rules).toMatch(/allow read, write: if false/);
    expect(rules).not.toMatch(/allow create: if signedIn\(\) && request\.resource\.data\.uid == request\.auth\.uid/);
  });

  it("requires a matching uid on user creation", () => {
    expect(rules).toMatch(/allow create: if owner\(uid\) && request\.resource\.data\.uid == uid/);
  });
});
