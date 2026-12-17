/**
 * Small, hand-authored language metadata shared by the full content packs and the
 * lightweight catalog. Keeping it here means the marketing page and learner state
 * do not need to import the compiled curriculum just to know a language's name.
 */
export type LanguageId = "es" | "ja" | "fr" | "de";

export interface LanguageMeta {
  id: LanguageId;
  name: string;
  nativeName: string;
  /** Short code shown in the language mark, e.g. ES. */
  code: string;
  tagline: string;
  speechLocale: string;
  /** Some scripts are taught through romanization for beginners. */
  romanized: boolean;
}

export const languageMeta: Record<LanguageId, LanguageMeta> = {
  es: {
    id: "es",
    name: "Spanish",
    nativeName: "Español",
    code: "ES",
    tagline: "Warm, widely spoken, and forgiving of mistakes.",
    speechLocale: "es-ES",
    romanized: false,
  },
  ja: {
    id: "ja",
    name: "Japanese",
    nativeName: "日本語",
    code: "JA",
    tagline: "Start with sounds and politeness, not kanji overload.",
    speechLocale: "ja-JP",
    romanized: true,
  },
  fr: {
    id: "fr",
    name: "French",
    nativeName: "Français",
    code: "FR",
    tagline: "Elegant patterns, tiny sounds, and a lot of overlap with English.",
    speechLocale: "fr-FR",
    romanized: false,
  },
  de: {
    id: "de",
    name: "German",
    nativeName: "Deutsch",
    code: "DE",
    tagline: "Clear rules, compound words, and a surprisingly regular core.",
    speechLocale: "de-DE",
    romanized: false,
  },
};

export const languageIds: LanguageId[] = ["es", "ja", "fr", "de"];
