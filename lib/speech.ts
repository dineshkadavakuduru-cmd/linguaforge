let cachedVoices: SpeechSynthesisVoice[] = [];

function loadVoices() {
  if (!canSpeak()) return [];
  try {
    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) cachedVoices = voices;
  } catch {
    return [];
  }
  return cachedVoices;
}

export function canSpeak() {
  return typeof window !== "undefined"
    && typeof SpeechSynthesisUtterance !== "undefined"
    && typeof window.speechSynthesis?.getVoices === "function"
    && typeof window.speechSynthesis?.speak === "function";
}

/** True when an installed voice matches the language, not just the speech API. */
export function hasVoiceFor(locale: string) {
  if (!canSpeak()) return false;
  const language = locale.split("-")[0].toLowerCase();
  return loadVoices().some((voice) => voice.lang.replace("_", "-").toLowerCase().startsWith(language));
}

/**
 * Speak a phrase in the target language. Picks a matching installed voice when the
 * browser has one, otherwise falls back to the system voice so audio still works.
 * Returns "native", "fallback", or null when speech is unavailable.
 */
export function speak(text: string, locale: string): "native" | "fallback" | null {
  if (!canSpeak() || !text) return null;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locale;
    utterance.rate = 0.9;
    utterance.pitch = 1;
    const voices = loadVoices();
    const exact = voices.find((voice) => voice.lang.replace("_", "-").toLowerCase() === locale.toLowerCase());
    const prefix = voices.find((voice) => voice.lang.replace("_", "-").toLowerCase().startsWith(locale.split("-")[0].toLowerCase()));
    const match = exact ?? prefix;
    if (match) utterance.voice = match;
    synth.speak(utterance);
    return match ? "native" : "fallback";
  } catch {
    return null;
  }
}

if (canSpeak()) {
  window.speechSynthesis.onvoiceschanged = () => loadVoices();
}
