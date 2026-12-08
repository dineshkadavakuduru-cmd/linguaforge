import generated from "@/content/catalog.json";
import { languageIds, languageMeta, type LanguageId, type LanguageMeta } from "@/lib/content/languages";

export interface CatalogSkill {
  id: string;
  title: string;
  level: "A1" | "A2" | "B1";
  unitId: string;
}

export interface CatalogSample {
  target: string;
  romanization?: string;
}

export interface CatalogLanguage extends LanguageMeta {
  sample: CatalogSample | null;
  skills: CatalogSkill[];
}

type GeneratedCatalog = {
  corpusSize: number;
  languages: Record<string, { sample: CatalogSample | null; skills: CatalogSkill[] }>;
};

const catalogData = generated as GeneratedCatalog;

/**
 * Everything the marketing page and learner state need to describe the course.
 * This module deliberately imports no compiled curriculum, so routes that only
 * need names, counts and skill ids stay small.
 */
export const languageCatalog: CatalogLanguage[] = languageIds.map((id) => {
  const entry = catalogData.languages[id];
  return {
    ...languageMeta[id],
    sample: entry?.sample ?? null,
    skills: entry?.skills ?? [],
  };
});

export const languageCatalogById: Record<LanguageId, CatalogLanguage> = Object.fromEntries(
  languageCatalog.map((language) => [language.id, language]),
) as Record<LanguageId, CatalogLanguage>;

/** Total quizzable items across all languages, measured at content generation. */
export const corpusSize = catalogData.corpusSize;

export function isLanguageId(value: string): value is LanguageId {
  return value === "es" || value === "ja" || value === "fr" || value === "de";
}

/** Skills for a language in course order, without loading phrase text. */
export function catalogSkills(lang: string): CatalogSkill[] {
  return isLanguageId(lang) ? languageCatalogById[lang].skills : [];
}

/** Unit number (1-based) for a skill id such as u05-core. */
export function skillUnitIndex(skillId: string): number {
  const match = /^u(\d{2})-/.exec(skillId);
  return match ? Number(match[1]) : 0;
}

/** First skill at or after the placement unit; mirrors the full pack helper. */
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
  const skills = catalogSkills(lang);
  return (skills.find((skill) => skillUnitIndex(skill.id) >= start) ?? skills[0])?.id;
}
