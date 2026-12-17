/**
 * Route handlers do not impose a body-size limit. Reading a request as JSON is
 * therefore an unbounded allocation before any validation runs, which turns
 * every authenticated POST into a memory-exhaustion lever.
 *
 * Read the stream in chunks and stop as soon as the cap is crossed. `limit` is
 * counted in UTF-8 bytes, not characters.
 */
export const MAX_JSON_BYTES = 8 * 1024;

export type LimitedJson =
  | { ok: true; value: unknown }
  | { ok: false; reason: "too-large" | "invalid" };

export async function readLimitedJson(
  request: Request,
  maxBytes: number = MAX_JSON_BYTES,
): Promise<LimitedJson> {
  const declared = Number(request.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > maxBytes) {
    return { ok: false, reason: "too-large" };
  }

  const reader = request.body?.getReader();
  if (!reader) return { ok: false, reason: "invalid" };

  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, reason: "too-large" };
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } catch {
    return { ok: false, reason: "invalid" };
  }

  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, reason: "invalid" };
  }
}
