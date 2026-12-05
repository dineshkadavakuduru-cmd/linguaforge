import { getUnits, type LanguageId, type UnitView } from "@/lib/content/packs";
import { placementStartUnit, progressKey, type LearnerState } from "@/lib/learner/state";

export type UnitStatus = "completed" | "current" | "locked" | "review";

export const UNIT_PASS_MASTERY = 0.75;

export interface UnitProgressView {
  unit: UnitView;
  status: UnitStatus;
  mastery: number;
  startedSkills: number;
  completedSkills: number;
}

function unitSkills(unit: UnitView) {
  return unit.skills;
}

export function unitCompleted(state: LearnerState, lang: LanguageId, unit: UnitView) {
  const skills = unitSkills(unit);
  if (skills.length === 0) return false;
  return skills.every((skill) => (state.progress[progressKey(lang, skill.id)]?.mastery ?? 0) >= UNIT_PASS_MASTERY);
}

/**
 * A path with four honest states: finished, the one you are on, locked ahead, and
 * earlier units opened by placement that you have not actually finished.
 */
export function unitProgress(state: LearnerState, lang: LanguageId): UnitProgressView[] {
  const units = getUnits(lang);
  const start = placementStartUnit(state.settings.level, state.settings.placementUnit);
  let currentTaken = false;
  return units.map((unit) => {
    const scores = unit.skills.map((skill) => state.progress[progressKey(lang, skill.id)]?.mastery ?? 0);
    const mastery = scores.length ? scores.reduce((total, score) => total + score, 0) / scores.length : 0;
    const startedSkills = unit.skills.filter((skill) => Boolean(state.progress[progressKey(lang, skill.id)])).length;
    const completedSkills = unit.skills.filter(
      (skill) => (state.progress[progressKey(lang, skill.id)]?.mastery ?? 0) >= UNIT_PASS_MASTERY,
    ).length;
    const completed = unitCompleted(state, lang, unit);
    let status: UnitStatus;
    if (completed) {
      status = "completed";
    } else if (!currentTaken && unit.index >= start) {
      status = "current";
      currentTaken = true;
    } else if (unit.index < start) {
      status = "review";
    } else {
      status = "locked";
    }
    return { unit, status, mastery, startedSkills, completedSkills };
  });
}

export function currentUnit(state: LearnerState, lang: LanguageId): UnitProgressView | undefined {
  const units = unitProgress(state, lang);
  return units.find((entry) => entry.status === "current") ?? units[units.length - 1];
}

export interface LearnerStats {
  wordsLearned: number;
  phrasesLearned: number;
  reviewAccuracy: number | null;
  reviewAttempts: number;
  unitsCompleted: number;
  timeSpentSeconds: number;
  skillsStarted: number;
}

export function learnerStats(state: LearnerState): LearnerStats {
  const words = new Set<string>();
  const phrases = new Set<string>();
  let unitsCompleted = 0;

  for (const lang of state.settings.activeLanguages) {
    for (const entry of unitProgress(state, lang)) {
      if (entry.status === "completed") unitsCompleted += 1;
      for (const skill of entry.unit.skills) {
        const progress = state.progress[progressKey(lang, skill.id)];
        if (!progress || progress.mastery <= 0) continue;
        for (const phrase of skill.phrases) {
          const key = phrase.itemId ?? `${lang}:${phrase.target}`;
          if (phrase.kind === "word") words.add(key);
          else phrases.add(key);
        }
      }
    }
  }

  let attempts = 0;
  let correct = 0;
  let skillsStarted = 0;
  for (const progress of Object.values(state.progress)) {
    if (progress.attempts <= 0) continue;
    skillsStarted += 1;
    attempts += progress.attempts;
    correct += progress.correct;
  }

  return {
    wordsLearned: words.size,
    phrasesLearned: phrases.size,
    reviewAccuracy: attempts > 0 ? Math.round((correct / attempts) * 100) : null,
    reviewAttempts: attempts,
    unitsCompleted,
    timeSpentSeconds: state.timeSpentSeconds ?? 0,
    skillsStarted,
  };
}

export function formatDuration(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`;
}
