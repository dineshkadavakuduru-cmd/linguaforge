import { courses, getUnitGrammar, type CefrLevel, type CurriculumUnit, type ItemKind } from "@/lib/content/curriculum";

export type LanguageId = "es" | "ja" | "fr" | "de";

export interface Phrase {
  /** English meaning. Always natural English, not a literal gloss. */
  en: string;
  /** The phrase in the target language, with correct script. */
  target: string;
  /** Latin transliteration for scripts that need one (Japanese). */
  romanization?: string;
  /** One short teaching note shown as the explanation. */
  note: string;
  /** Stable curriculum item id, useful for analytics-free progress links. */
  itemId?: string;
  /** A real sentence that uses this word or phrase. */
  example?: string;
  exampleEn?: string;
  difficulty?: CefrLevel;
  kind?: ItemKind;
}

export interface Skill {
  id: string;
  title: string;
  level: "A1" | "A2" | "B1";
  summary: string;
  phrases: Phrase[];
  /** Unit this skill belongs to (u01, u02, …). */
  unitId?: string;
}

export interface UnitView {
  id: string;
  index: number;
  cefr: CefrLevel;
  title: string;
  summary: string;
  itemCount: number;
  skills: Skill[];
  grammar?: Phrase;
}

export interface LanguagePack {
  id: LanguageId;
  name: string;
  nativeName: string;
  /** Short code shown in the language mark, e.g. ES. */
  code: string;
  tagline: string;
  speechLocale: string;
  /** Some scripts are taught through romanization for beginners. */
  romanized: boolean;
  skills: Skill[];
  units: UnitView[];
}

const meta: Record<LanguageId, Omit<LanguagePack, "skills" | "units">> = {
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

function toPhrase(item: CurriculumUnit["items"][number]): Phrase {
  return {
    en: item.en,
    target: item.target,
    ...(item.romanization ? { romanization: item.romanization } : {}),
    note: item.note,
    itemId: item.id,
    example: item.example,
    exampleEn: item.exampleEn,
    difficulty: item.difficulty,
    kind: item.kind,
  };
}

function toUnit(unit: CurriculumUnit): UnitView {
  const byId = new Map(unit.items.map((item) => [item.id, item]));
  const skills: Skill[] = unit.skills.map((skill) => ({
    id: skill.id,
    // Skill titles repeat across units ("Key words"), so the unit title is part
    // of the visible name anywhere a skill is listed on its own.
    title: `${unit.title}: ${skill.title}`,
    level: unit.cefr,
    summary: skill.summary,
    unitId: unit.id,
    phrases: skill.itemIds
      .map((id) => byId.get(id))
      .filter((item): item is CurriculumUnit["items"][number] => Boolean(item))
      .filter((item) => item.kind !== "grammar")
      .map(toPhrase),
  }));
  const grammar = getUnitGrammar(unit);
  return {
    id: unit.id,
    index: unit.index,
    cefr: unit.cefr,
    title: unit.title,
    summary: unit.summary,
    itemCount: unit.items.length,
    skills,
    ...(grammar ? { grammar: toPhrase(grammar) } : {}),
  };
}

function buildPack(lang: LanguageId): LanguagePack {
  const units = courses[lang].units.map(toUnit);
  return {
    ...meta[lang],
    skills: units.flatMap((unit) => unit.skills),
    units,
  };
}

export const languagePacks: Record<LanguageId, LanguagePack> = {
  es: buildPack("es"),
  ja: buildPack("ja"),
  fr: buildPack("fr"),
  de: buildPack("de"),
};
export const languageList: LanguagePack[] = [languagePacks.es, languagePacks.ja, languagePacks.fr, languagePacks.de];

export function isLanguageId(value: string): value is LanguageId {
  return value === "es" || value === "ja" || value === "fr" || value === "de";
}

export function getPack(lang: string): LanguagePack | undefined {
  return isLanguageId(lang) ? languagePacks[lang] : undefined;
}

export function getSkill(lang: string, skillId: string): Skill | undefined {
  return getPack(lang)?.skills.find((skill) => skill.id === skillId);
}

export function getRootSkill(lang: string): string | undefined {
  return getPack(lang)?.skills[0]?.id;
}

export function getUnits(lang: string): UnitView[] {
  return getPack(lang)?.units ?? [];
}

export function getUnitView(lang: string, unitId: string): UnitView | undefined {
  return getPack(lang)?.units.find((unit) => unit.id === unitId);
}

/** Unit number (1-based) for a skill id such as u05-core. */
export function skillUnitIndex(skillId: string): number {
  const match = /^u(\d{2})-/.exec(skillId);
  return match ? Number(match[1]) : 0;
}

export function getSkillUnit(lang: string, skillId: string): UnitView | undefined {
  const index = skillUnitIndex(skillId);
  return getUnits(lang).find((unit) => unit.index === index);
}

export function placementSkillId(
  lang: string,
  level: "beginner" | "some" | "confident",
  placementUnit?: number,
): string | undefined {
  const byLevel = level === "some" ? 5 : level === "confident" ? 9 : 1;
  const start =
    typeof placementUnit === "number" && Number.isFinite(placementUnit)
      ? Math.max(1, Math.min(18, Math.round(placementUnit)))
      : byLevel;
  const unit = getUnits(lang).find((entry) => entry.index >= start) ?? getUnits(lang)[0];
  return unit?.skills[0]?.id;
}

/** The next skill in course order, used to mix one new item set into a review. */
export function getNextSkillId(lang: string, skillId: string): string | undefined {
  const skills = getPack(lang)?.skills ?? [];
  const index = skills.findIndex((skill) => skill.id === skillId);
  if (index < 0) return undefined;
  return skills[index + 1]?.id;
}

/** Total quiz phrases, used for the honest "corpus size" line in the footer. */
export const corpusSize = languageList.reduce(
  (total, language) => total + language.skills.reduce((sum, skill) => sum + skill.phrases.length, 0),
  0,
);
