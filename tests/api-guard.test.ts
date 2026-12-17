import { describe, expect, it } from "vitest";
import { readLimitedJson } from "@/lib/server/body";

function post(body: BodyInit, headers: Record<string, string> = {}) {
  const init = { method: "POST", body, headers, duplex: "half" } as RequestInit;
  return new Request("http://localhost/api/test", init);
}

describe("readLimitedJson", () => {
  it("parses a normal JSON body", async () => {
    const result = await readLimitedJson(post(JSON.stringify({ exerciseId: "es-u01-core-0" })));
    expect(result).toEqual({ ok: true, value: { exerciseId: "es-u01-core-0" } });
  });

  it("rejects a declared content-length above the cap", async () => {
    const result = await readLimitedJson(
      post("{}", { "content-length": String(9 * 1024) }),
    );
    expect(result).toEqual({ ok: false, reason: "too-large" });
  });

  it("stops reading a streamed body above the cap even without content-length", async () => {
    const chunk = new Uint8Array(4 * 1024).fill(32);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let index = 0; index < 8; index += 1) controller.enqueue(chunk);
        controller.close();
      },
    });
    const result = await readLimitedJson(post(stream as unknown as BodyInit, { "transfer-encoding": "chunked" }));
    expect(result).toEqual({ ok: false, reason: "too-large" });
  });

  it("rejects malformed JSON without throwing", async () => {
    const result = await readLimitedJson(post("{nope"));
    expect(result).toEqual({ ok: false, reason: "invalid" });
  });
});
