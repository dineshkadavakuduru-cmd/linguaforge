import { describe, expect, it } from "vitest";
import {
  addDays,
  applyAnswer,
  applyLessonComplete,
  applySettings,
  computeStreak,
  createInitialState,
  getDueSkills,
  getNewSkills,
  getNextSkill,
  mergeStates,
  progressKey,
  sanitizeState,
  todayKey,
} from "@/lib/learner/state";

const exercise = { lang: "es" as const, skillId: "u01-core" };
const frExercise = { lang: "fr" as const, skillId: "u01-core" };
const now = new Date("2026-12-04T18:00:00Z");

describe("learner state", () => {
  it("does not award mastery for repeated wrong answers", () => {
    let state = createInitialState(now);
    for (let index = 0; index < 20; index++) state = applyAnswer(state, exercise, false, 5000, now).state;
    expect(state.progress["es/u01-core"].mastery).toBe(0);
  });
  it("creates an empty, versioned state", () => {
    const state = createInitialState(now);
    expect(state.version).toBe(1);
    expect(state.xp).toBe(0);
    expect(state.settings.onboardingComplete).toBe(false);
    expect(state.daily.date).toBe(todayKey(now));
  });

  it("awards XP only for correct answers and schedules a future review", () => {
    const base = createInitialState(now);
    const right = applyAnswer(base, exercise, true, 2_000, now);
    expect(right.xpEarned).toBe(10);
    expect(right.state.xp).toBe(10);
    expect(right.state.daily.correct).toBe(1);
    expect(right.state.daily.answered).toBe(1);
    expect(right.progress.card.reps).toBe(1);
    expect(new Date(right.progress.card.due).getTime()).toBeGreaterThan(now.getTime());

    const wrong = applyAnswer(right.state, exercise, false, 2_000, now);
    expect(wrong.xpEarned).toBe(0);
    expect(wrong.state.xp).toBe(10);
    expect(wrong.progress.attempts).toBe(2);
    expect(wrong.progress.correct).toBe(1);
    expect(wrong.progress.card.lapses).toBeGreaterThanOrEqual(0);
  });

  it("counts a consecutive streak and tolerates a rest day", () => {
    const today = todayKey(now);
    const days = [addDays(today, -2), addDays(today, -1), today];
    expect(computeStreak(days, now)).toBe(3);
    expect(computeStreak([addDays(today, -2)], now)).toBe(0);
    expect(computeStreak([addDays(today, -1)], now)).toBe(1);
  });

  it("adds the lesson bonus and never drops below zero freezes", () => {
    const base = createInitialState(now);
    const done = applyLessonComplete(base, now);
    expect(done.xp).toBe(20);
    expect(done.lessonsCompleted).toBe(1);
    expect(done.firstLessonAt).not.toBeNull();
    expect(done.freezes).toBeGreaterThanOrEqual(0);
    expect(done.freezes).toBeLessThanOrEqual(2);
  });

  it("queues due skills and offers unseen skills", () => {
    const base = applySettings(createInitialState(now), { onboardingComplete: true, activeLanguages: ["es"] });
    expect(getNewSkills(base, 2)).toHaveLength(2);
    expect(getNextSkill(base)?.isReview).toBe(false);

    const answered = applyAnswer(base, exercise, true, 1_000, now).state;
    const key = progressKey("es", "u01-core");
    answered.progress[key].card.due = new Date(now.getTime() - 86_400_000).toISOString();
    const due = getDueSkills(answered, now);
    expect(due).toHaveLength(1);
    expect(due[0].skillId).toBe("u01-core");
    expect(getNextSkill(answered)?.isReview).toBe(true);
  });

  it("merges a guest's history into an account without subtracting progress", () => {
    const guest = applyAnswer(createInitialState(now), exercise, true, 1_000, now).state;
    const account = applyAnswer(createInitialState(now), frExercise, true, 1_000, now).state;
    account.xp = 50;
    account.activeDays = [addDays(todayKey(now), -3)];

    const merged = mergeStates(account, guest, now);
    expect(merged.xp).toBe(50);
    expect(Object.keys(merged.progress)).toEqual(
      expect.arrayContaining([progressKey("es", "u01-core"), progressKey("fr", "u01-core")]),
    );
    expect(merged.activeDays).toEqual(expect.arrayContaining([addDays(todayKey(now), -3), todayKey(now)]));
  });

  it("rejects a state from an unknown schema instead of guessing", () => {
    expect(sanitizeState({ version: 999, settings: { activeLanguages: ["es"] } })).toBeNull();
    expect(sanitizeState("nope")).toBeNull();
    const repaired = sanitizeState({
      version: 1,
      settings: { activeLanguages: ["xx", "ja"] },
      activeDays: ["2026-12-01", 4],
      progress: null,
    });
    expect(repaired?.settings.activeLanguages).toEqual(["ja"]);
    expect(repaired?.activeDays).toEqual(["2026-12-01"]);
    expect(repaired?.progress).toEqual({});
  });
});
