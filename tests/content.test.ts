import { describe, expect, it } from "vitest";
import { buildSession, getDemoExercise, isAnswerCorrect, normalizeAnswer } from "@/lib/content/exercises";
import { languageList } from "@/lib/content/packs";

describe("content engine", () => {
  const esSkill = languageList.find((pack) => pack.id === "es")!.skills[0].id;

  it("builds a deterministic session for the same seed", () => {
    const first = buildSession({ lang: "es", skillId: esSkill, seed: 1234 });
    const second = buildSession({ lang: "es", skillId: esSkill, seed: 1234 });
    expect(first.map((item) => item.id)).toEqual(second.map((item) => item.id));
    expect(first.map((item) => item.answer)).toEqual(second.map((item) => item.answer));
  });

  it("builds eight exercises for every authored language and skill", () => {
    for (const pack of languageList) {
      for (const skill of pack.skills) {
        const session = buildSession({ lang: pack.id, skillId: skill.id, seed: 99 });
        expect(session, `${pack.id}/${skill.id}`).toHaveLength(8);
        for (const exercise of session) {
          expect(exercise.answer.trim().length).toBeGreaterThan(0);
          expect(exercise.accepted.length).toBeGreaterThan(0);
          expect(exercise.explanation.trim().length).toBeGreaterThan(0);
          expect(exercise.prompt.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("always includes the answer among multiple-choice options", () => {
    for (const pack of languageList) {
      const session = buildSession({ lang: pack.id, skillId: pack.skills[0].id, seed: 5, size: 12 });
      for (const exercise of session.filter((item) => item.kind === "choice")) {
        expect(exercise.options, exercise.id).toContain(exercise.answer);
        expect(new Set(exercise.options).size, exercise.id).toBe(exercise.options?.length);
      }
    }
  });

  it("word-bank tokens contain every word of the answer", () => {
    const session = buildSession({ lang: "es", skillId: esSkill, seed: 22, size: 10 });
    for (const exercise of session.filter((item) => item.kind === "wordbank")) {
      const answerWords = exercise.answer.split(/\s+/);
      for (const word of answerWords) {
        expect(exercise.tokens, exercise.id).toContain(word);
      }
    }
  });

  it("uses romaji for Japanese listening rather than requiring kana typing", () => {
    const session = buildSession({ lang: "ja", skillId: languageList.find((pack) => pack.id === "ja")!.skills[0].id, seed: 3, size: 8 });
    const listen = session.filter((item) => item.kind === "listen");
    expect(listen.length).toBeGreaterThan(0);
    for (const exercise of listen) {
      expect(exercise.answer).toMatch(/^[a-z\s]+$/i);
    }
  });

  it("normalises accents, casing, and punctuation for typed answers", () => {
    expect(normalizeAnswer("Hola, ¿cómo estás?")).toBe("hola como estas");
    expect(normalizeAnswer("  BUENOS   DÍAS. ")).toBe("buenos dias");
    const exercise = buildSession({ lang: "es", skillId: esSkill, seed: 7, size: 4 }).find(
      (item) => item.kind === "translate",
    );
    expect(exercise).toBeDefined();
    if (exercise) {
      expect(isAnswerCorrect(exercise, exercise.answer.toLocaleUpperCase().replace(/[¿?¡!.]/g, ""))).toBe(true);
      expect(isAnswerCorrect(exercise, "definitely not the answer")).toBe(false);
      expect(isAnswerCorrect(exercise, "   ")).toBe(false);
    }
  });

  it("produces a stable landing demo", () => {
    const demo = getDemoExercise("es");
    expect(demo).not.toBeNull();
    expect(demo?.kind).toBe("choice");
    expect(demo?.options).toContain(demo?.answer);
  });
});
