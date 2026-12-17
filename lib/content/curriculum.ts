import esCourse from "@/content/curriculum/es.json";
import jaCourse from "@/content/curriculum/ja.json";
import frCourse from "@/content/curriculum/fr.json";
import deCourse from "@/content/curriculum/de.json";

export type CefrLevel = "A1" | "A2" | "B1";
export type ItemKind = "word" | "phrase" | "line" | "grammar";
export type ReviewStatus = "needs-native-review" | "reviewed";

export interface CurriculumItem {
  id: string;
  kind: ItemKind;
  target: string;
  en: string;
  romanization?: string;
  example: string;
  exampleEn: string;
  audioText: string;
  note: string;
  difficulty: CefrLevel;
  courseOrder: number;
  /** Measured corpus rank from an openly licensed list, or null when none applies. */
  corpusRank: number | null;
  tags: string[];
  reviewStatus: ReviewStatus;
  source: string;
}

export interface CurriculumSkill {
  id: string;
  title: string;
  summary: string;
  itemIds: string[];
}

export interface CurriculumUnit {
  id: string;
  index: number;
  cefr: CefrLevel;
  title: string;
  summary: string;
  items: CurriculumItem[];
  skills: CurriculumSkill[];
}

export interface Course {
  schemaVersion: number;
  language: "es" | "ja" | "fr" | "de";
  generatedBy: string;
  units: CurriculumUnit[];
}

export const COURSE_GENERATED_AT = "2026-12-05";

export const courses: Record<Course["language"], Course> = {
  es: esCourse as Course,
  ja: jaCourse as Course,
  fr: frCourse as Course,
  de: deCourse as Course,
};

export function getCourse(lang: string): Course | undefined {
  if (lang === "es" || lang === "ja" || lang === "fr" || lang === "de") return courses[lang];
  return undefined;
}

export function getUnit(lang: string, unitId: string): CurriculumUnit | undefined {
  return getCourse(lang)?.units.find((unit) => unit.id === unitId);
}

export function getItem(lang: string, itemId: string): CurriculumItem | undefined {
  for (const unit of getCourse(lang)?.units ?? []) {
    const item = unit.items.find((entry) => entry.id === itemId);
    if (item) return item;
  }
  return undefined;
}

/** The one grammar note per unit. It is taught, but never used as a quiz phrase. */
export function getUnitGrammar(unit: CurriculumUnit): CurriculumItem | undefined {
  return unit.items.find((item) => item.kind === "grammar");
}

export function courseStats(lang: string) {
  const course = getCourse(lang);
  if (!course) return { units: 0, skills: 0, items: 0, words: 0, phrases: 0, flagged: 0 };
  const items = course.units.flatMap((unit) => unit.items);
  return {
    units: course.units.length,
    skills: course.units.reduce((total, unit) => total + unit.skills.length, 0),
    items: items.length,
    words: items.filter((item) => item.kind === "word").length,
    phrases: items.filter((item) => item.kind !== "grammar").length,
    flagged: items.filter((item) => item.reviewStatus === "needs-native-review").length,
  };
}

/**
 * Units are ordered A1 → A2 → B1. Placement opens a unit without pretending the
 * learner has finished the ones before it.
 */
export function placementUnitIndex(level: "beginner" | "some" | "confident"): number {
  if (level === "some") return 4; // u05
  if (level === "confident") return 8; // u09
  return 0;
}
