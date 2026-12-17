import { describe, expect, it } from "vitest";
import { toFriendlyAuthError } from "@/lib/auth/errors";

describe("auth error copy", () => {
  it("maps known Firebase codes to specific, actionable copy", () => {
    const invalidKey = toFriendlyAuthError({ code: "auth/api-key-not-valid" });
    expect(invalidKey.title).toMatch(/not configured/i);
    expect(invalidKey.message).toMatch(/guest/i);
    expect(invalidKey.message).not.toMatch(/api-key-not-valid|auth\//i);

    const wrong = toFriendlyAuthError({ code: "auth/wrong-password" });
    expect(wrong.field).toBe("password");
    expect(wrong.message).toMatch(/forgot password/i);

    const domain = toFriendlyAuthError({ code: "auth/unauthorized-domain" });
    expect(domain.message).toMatch(/Authorized domains/i);
  });

  it("never leaks the raw SDK code or message for unknown failures", () => {
    const friendly = toFriendlyAuthError(new Error("Firebase: Error (auth/very-secret-internal-detail)."));
    expect(friendly.code).toBe("unknown");
    expect(friendly.message).not.toMatch(/very-secret-internal-detail|auth\//);
    expect(friendly.title.length).toBeGreaterThan(0);
  });

  it("handles non-object input safely", () => {
    expect(toFriendlyAuthError(null).title).toBeTruthy();
    expect(toFriendlyAuthError(undefined).message).toMatch(/guest/i);
  });
});
