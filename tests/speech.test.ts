import { afterEach, expect, it, vi } from "vitest";
import { canSpeak, speak } from "@/lib/speech";

afterEach(() => vi.unstubAllGlobals());

it("handles a present-but-unavailable speech API without crashing", () => {
  vi.stubGlobal("window", { speechSynthesis: undefined });
  expect(canSpeak()).toBe(false);
  expect(speak("hola", "es-ES")).toBeNull();
});

it("handles a synchronous speech engine failure", () => {
  vi.stubGlobal("window", { speechSynthesis: {
    getVoices: () => [], cancel: () => { throw new Error("unavailable"); }, speak: () => {},
  } });
  vi.stubGlobal("SpeechSynthesisUtterance", class {});
  expect(speak("hola", "es-ES")).toBeNull();
});
