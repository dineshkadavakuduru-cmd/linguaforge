import { describe, expect, it } from "vitest";
import { buildMixedSession, buildSession } from "@/lib/content/exercises";
import { courses } from "@/lib/content/curriculum";
import { getPack, languageList } from "@/lib/content/packs";
import { applyAnswer, applyLessonComplete, createInitialState, mergeStates, placementStartUnit, progressKey, sanitizeState } from "@/lib/learner/state";
import { learnerStats, unitProgress } from "@/lib/learner/units";

describe("curriculum", () => {
  it("ships 18 ordered units and at least 300 items per language", () => {
    for (const pack of languageList) {
      const course = courses[pack.id];
      expect(course.units).toHaveLength(18);
      const items = course.units.flatMap((unit) => unit.items);
      expect(items.length).toBeGreaterThanOrEqual(300);
      expect(course.units.filter((unit) => unit.cefr === "A1")).toHaveLength(10);
      expect(course.units.filter((unit) => unit.cefr === "A2")).toHaveLength(8);
      for (const unit of course.units) {
        expect(unit.items).toHaveLength(17);
        expect(unit.skills).toHaveLength(2);
        expect(unit.items.filter((item) => item.kind === "grammar")).toHaveLength(1);
        expect(unit.items.every((item) => item.en.trim().length > 0)).toBe(true);
      }
    }
  });

  it("gives every Japanese item a romaji reading", () => {
    for (const unit of courses.ja.units) {
      for (const item of unit.items) {
        expect(item.romanization?.trim(), item.id).toBeTruthy();
      }
    }
  });

  it("excludes grammar notes from quiz phrases", () => {
    const pack = getPack("es")!;
    for (const skill of pack.skills) {
      for (const phrase of skill.phrases) {
        expect(phrase.kind).not.toBe("grammar");
      }
    }
  });

  it("mixes a due skill with the next unseen skill and keeps both ids", () => {
    const mixed = buildMixedSession({ lang: "es", skillId: "u01-core", size: 8, seed: 5 });
    expect(mixed).toHaveLength(8);
    const ids = new Set(mixed.map((exercise) => exercise.skillId));
    expect(ids).toEqual(new Set(["u01-core", "u01-use"]));
    expect(mixed.filter((exercise) => exercise.skillId === "u01-core")).toHaveLength(4);
  });

  it("keeps single-token sentences out of the word bank", () => {
    const session = buildSession({ lang: "es", skillId: "u01-core", size: 8, seed: 2 });
    for (const exercise of session.filter((item) => item.kind === "wordbank")) {
      expect(exercise.answer.split(/\s+/).length).toBeGreaterThan(1);
    }
  });
});

describe("course path and placement", () => {
  it("counts only unique correctly answered items, not the whole skill", () => {
    const base = createInitialState();
    const exercise = buildSession({ lang: "es", skillId: "u01-core", seed: 1 })[0];
    const wrong = applyAnswer(base, exercise, false, 5000).state;
    expect(learnerStats(wrong).wordsLearned).toBe(0);
    const right = applyAnswer(wrong, exercise, true, 5000).state;
    expect(learnerStats(right).wordsLearned).toBe(1);
    const repeated = applyAnswer(right, exercise, true, 5000).state;
    expect(learnerStats(repeated).wordsLearned).toBe(1);
    expect(learnerStats(sanitizeState(repeated)!).wordsLearned).toBe(1);
    expect(learnerStats(mergeStates(right, repeated)).wordsLearned).toBe(1);
  });

  it("maps placement levels to the first open unit", () => {
    expect(placementStartUnit("beginner")).toBe(1);
    expect(placementStartUnit("some")).toBe(5);
    expect(placementStartUnit("confident")).toBe(9);
    expect(placementStartUnit("beginner", 12)).toBe(12);
    expect(placementStartUnit("confident", 99)).toBe(18);
  });

  it("marks finished, current, earlier and locked units honestly", () => {
    const base = createInitialState(new Date("2026-12-04T18:00:00Z"));
    base.settings = { ...base.settings, level: "some", placementUnit: 5, activeLanguages: ["es"] };
    base.progress[progressKey("es", "u01-core")] = { mastery: 0.8 } as never;
    base.progress[progressKey("es", "u01-use")] = { mastery: 0.8 } as never;

    const units = unitProgress(base, "es");
    expect(units[0].status).toBe("completed");
    expect(units[4].status).toBe("current");
    expect(units[5].status).toBe("locked");
    expect(units[1].status).toBe("review");
  });

  it("records time spent and migrates demo-era skill keys", () => {
    const base = createInitialState(new Date("2026-12-04T18:00:00Z"));
    expect(applyLessonComplete(base, new Date("2026-12-04T18:10:00Z"), 95).timeSpentSeconds).toBe(95);

    const migrated = sanitizeState({
      version: 1,
      settings: { activeLanguages: ["es"] },
      progress: {
        "es/greetings": { lang: "es", skillId: "greetings", mastery: 0.5 },
      },
    });
    expect(migrated?.progress["es/u01-core"]?.skillId).toBe("u01-core");
    expect(migrated?.progress["es/greetings"]).toBeUndefined();
  });
});
