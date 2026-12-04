let cachedVoices: SpeechSynthesisVoice[] = [];

function loadVoices() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) cachedVoices = voices;
  return cachedVoices;
}

export function canSpeak() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/**
 * Speak a phrase in the target language. Picks a matching installed voice when the
 * browser has one; otherwise the browser falls back to its default voice.
 */
export function speak(text: string, locale: string) {
  if (!canSpeak() || !text) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = locale;
  utterance.rate = 0.9;
  utterance.pitch = 1;
  const voices = loadVoices();
  const exact = voices.find((voice) => voice.lang.replace("_", "-").toLowerCase() === locale.toLowerCase());
  const prefix = voices.find((voice) => voice.lang.replace("_", "-").toLowerCase().startsWith(locale.split("-")[0].toLowerCase()));
  if (exact ?? prefix) utterance.voice = (exact ?? prefix) as SpeechSynthesisVoice;
  synth.speak(utterance);
  return true;
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  window.speechSynthesis.onvoiceschanged = () => loadVoices();
}
