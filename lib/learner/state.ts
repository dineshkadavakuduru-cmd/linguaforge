import { createEmptyCard, fsrs, Rating, type Card } from "ts-fsrs";
import { getPack, languageList, placementSkillId, skillUnitIndex, type LanguageId } from "@/lib/content/packs";
import type { Exercise } from "@/lib/content/exercises";

export const LEARNER_VERSION = 1;

/** Units before the placement point are open for review, not forced. */
export function placementStartUnit(level: LevelChoice, placementUnit?: number): number {
  if (typeof placementUnit === "number" && Number.isFinite(placementUnit)) {
    return Math.max(1, Math.min(18, Math.round(placementUnit)));
  }
  if (level === "some") return 5;
  if (level === "confident") return 9;
  return 1;
}

/** Old four-skill demo ids map into the new 18-unit course. */
const legacySkillMap: Record<LanguageId, Record<string, string>> = {
  es: { greetings: "u01-core", "ser-estar": "u02-core", "present-verbs": "u08-core", numbers: "u04-core" },
  ja: { greetings: "u01-core", hiragana: "u01-core", particles: "u02-core", numbers: "u04-core" },
  fr: { greetings: "u01-core", "etre-avoir": "u02-core", "present-verbs": "u08-core", articles: "u03-core" },
  de: { greetings: "u01-core", "sein-haben": "u02-core", "present-verbs": "u08-core", articles: "u03-core" },
};

export interface StoredCard {
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  state: number;
  last_review?: string;
}

export interface SkillProgress {
  lang: LanguageId;
  skillId: string;
  card: StoredCard;
  mastery: number;
  attempts: number;
  correct: number;
  lastReviewedAt: string | null;
  firstSeenAt: string;
}

export type LevelChoice = "beginner" | "some" | "confident";

export interface LearnerSettings {
  name: string;
  activeLanguages: LanguageId[];
  level: LevelChoice;
  /** Unit number chosen by the placement check, 1–18. Falls back to the level. */
  placementUnit?: number;
  dailyGoalXp: number;
  onboardingComplete: boolean;
}

export interface DailyProgress {
  date: string;
  xp: number;
  answered: number;
  correct: number;
}

export interface LearnerState {
  version: number;
  settings: LearnerSettings;
  xp: number;
  freezes: number;
  activeDays: string[];
  progress: Record<string, SkillProgress>;
  /** Unique static items answered correctly. Older saves start empty, not guessed. */
  learnedItemIds?: string[];
  lessonsCompleted: number;
  /** Seconds spent inside lesson screens. Local only; never sent to analytics. */
  timeSpentSeconds: number;
  firstLessonAt: string | null;
  daily: DailyProgress;
  createdAt: string;
  savedAt: string;
}

const DEFAULT_SETTINGS: LearnerSettings = {
  name: "Learner",
  activeLanguages: ["es"],
  level: "beginner",
  dailyGoalXp: 40,
  onboardingComplete: false,
};

export function todayKey(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export function addDays(dateKey: string, amount: number) {
  const date = new Date(`${dateKey}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function createInitialState(now = new Date()): LearnerState {
  return {
    version: LEARNER_VERSION,
    settings: { ...DEFAULT_SETTINGS, activeLanguages: [...DEFAULT_SETTINGS.activeLanguages] },
    xp: 0,
    freezes: 0,
    activeDays: [],
    progress: {},
    learnedItemIds: [],
    lessonsCompleted: 0,
    timeSpentSeconds: 0,
    firstLessonAt: null,
    daily: { date: todayKey(now), xp: 0, answered: 0, correct: 0 },
    createdAt: now.toISOString(),
    savedAt: now.toISOString(),
  };
}

export function progressKey(lang: string, skillId: string) {
  return `${lang}/${skillId}`;
}

export function computeStreak(activeDays: string[], now = new Date()) {
  const days = new Set(activeDays);
  let cursor = todayKey(now);
  if (!days.has(cursor)) cursor = addDays(cursor, -1);
  let count = 0;
  while (days.has(cursor)) {
    count += 1;
    cursor = addDays(cursor, -1);
  }
  return count;
}

export function dailyXp(state: LearnerState, now = new Date()) {
  return state.daily.date === todayKey(now) ? state.daily.xp : 0;
}

export function skillMastery(progress?: SkillProgress) {
  return progress ? progress.mastery : 0;
}

function serializeCard(card: Card): StoredCard {
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    last_review: card.last_review ? card.last_review.toISOString() : undefined,
  };
}

function reviveCard(stored: StoredCard): Card {
  return {
    due: new Date(stored.due),
    stability: stored.stability,
    difficulty: stored.difficulty,
    elapsed_days: stored.elapsed_days,
    scheduled_days: stored.scheduled_days,
    reps: stored.reps,
    lapses: stored.lapses,
    state: stored.state,
    last_review: stored.last_review ? new Date(stored.last_review) : undefined,
  };
}

export interface AnswerResult {
  state: LearnerState;
  progress: SkillProgress;
  xpEarned: number;
  intervalDays: number;
}

const correctXp = 10;

/**
 * Apply one answer to FSRS and the daily counters. Pure: returns a new state.
 * A fast, confident correct answer is rated Easy; a slow one is Hard, so the
 * scheduler does not push fragile material far into the future.
 */
export function applyAnswer(
  state: LearnerState,
  exercise: Pick<Exercise, "lang" | "skillId" | "itemIds">,
  correct: boolean,
  responseTimeMs: number,
  now = new Date(),
): AnswerResult {
  const key = progressKey(exercise.lang, exercise.skillId);
  const existing = state.progress[key];
  const priorCard = existing ? reviveCard(existing.card) : createEmptyCard(now);
  const rating = correct ? (responseTimeMs < 3_500 ? Rating.Easy : responseTimeMs > 10_000 ? Rating.Hard : Rating.Good) : Rating.Again;
  const scheduler = fsrs({ enable_fuzz: false });
  const nextCard = scheduler.repeat(priorCard, now)[rating].card;
  const attempts = (existing?.attempts ?? 0) + 1;
  const correctAnswers = (existing?.correct ?? 0) + (correct ? 1 : 0);
  // FSRS repetitions include failures. Unlocking a unit must reflect successful
  // retrieval, not merely pressing Continue repeatedly.
  const mastery = Math.min(0.98, correctAnswers * 0.12) * (correctAnswers / attempts);
  const progress: SkillProgress = {
    lang: exercise.lang as LanguageId,
    skillId: exercise.skillId,
    card: serializeCard(nextCard),
    mastery,
    attempts,
    correct: correctAnswers,
    lastReviewedAt: now.toISOString(),
    firstSeenAt: existing?.firstSeenAt ?? now.toISOString(),
  };

  const today = todayKey(now);
  const daily = state.daily.date === today ? state.daily : { date: today, xp: 0, answered: 0, correct: 0 };
  const xpEarned = correct ? correctXp : 0;
  const nextDaily = {
    ...daily,
    xp: daily.xp + xpEarned,
    answered: daily.answered + 1,
    correct: daily.correct + (correct ? 1 : 0),
  };
  const activeDays = state.activeDays.includes(today) ? state.activeDays : [...state.activeDays, today].slice(-400);

  return {
    state: {
      ...state,
      xp: state.xp + xpEarned,
      progress: { ...state.progress, [key]: progress },
      learnedItemIds: correct
        ? Array.from(new Set([...(state.learnedItemIds ?? []), ...(exercise.itemIds ?? [])]))
        : state.learnedItemIds ?? [],
      daily: nextDaily,
      activeDays,
      savedAt: now.toISOString(),
    },
    progress,
    xpEarned,
    intervalDays: nextCard.scheduled_days,
  };
}

export function applyLessonComplete(state: LearnerState, now = new Date(), secondsSpent = 0) {
  const today = todayKey(now);
  const activeDays = state.activeDays.includes(today) ? state.activeDays : [...state.activeDays, today].slice(-400);
  const streak = computeStreak(activeDays, now);
  const earnedFreeze = streak > 0 && streak % 7 === 0 && state.freezes < 2;
  return {
    ...state,
    xp: state.xp + 20,
    lessonsCompleted: state.lessonsCompleted + 1,
    timeSpentSeconds: state.timeSpentSeconds + Math.max(0, Math.round(secondsSpent)),
    firstLessonAt: state.firstLessonAt ?? now.toISOString(),
    freezes: earnedFreeze ? Math.min(2, state.freezes + 1) : state.freezes,
    activeDays,
    daily: state.daily.date === today ? { ...state.daily, xp: state.daily.xp + 20 } : { date: today, xp: 20, answered: 0, correct: 0 },
    savedAt: now.toISOString(),
  };
}

export function applySettings(state: LearnerState, settings: Partial<LearnerSettings>, now = new Date()): LearnerState {
  return {
    ...state,
    settings: { ...state.settings, ...settings },
    savedAt: now.toISOString(),
  };
}

export function useFreeze(state: LearnerState, now = new Date()): LearnerState {
  if (state.freezes <= 0) return state;
  const today = todayKey(now);
  const yesterday = addDays(today, -1);
  const activeDays = state.activeDays.includes(yesterday) ? state.activeDays : [...state.activeDays, yesterday].slice(-400);
  return { ...state, freezes: state.freezes - 1, activeDays, savedAt: now.toISOString() };
}

export interface ReviewItem {
  lang: LanguageId;
  skillId: string;
  title: string;
  mastery: number;
  due: string;
  overdueDays: number;
}

/** Skills whose FSRS due date has passed, plus skills never practised in active languages. */
export function getDueSkills(state: LearnerState, now = new Date()): ReviewItem[] {
  const items: ReviewItem[] = [];
  for (const lang of state.settings.activeLanguages) {
    const pack = getPack(lang);
    if (!pack) continue;
    for (const skill of pack.skills) {
      const progress = state.progress[progressKey(lang, skill.id)];
      if (!progress) continue;
      const due = new Date(progress.card.due);
      if (due.getTime() <= now.getTime()) {
        const overdueDays = Math.max(0, Math.floor((now.getTime() - due.getTime()) / 86_400_000));
        items.push({
          lang,
          skillId: skill.id,
          title: skill.title,
          mastery: progress.mastery,
          due: progress.card.due,
          overdueDays,
        });
      }
    }
  }
  return items.sort((a, b) => b.overdueDays - a.overdueDays);
}

export function getNewSkills(state: LearnerState, limit = 4): ReviewItem[] {
  const items: ReviewItem[] = [];
  const start = placementStartUnit(state.settings.level, state.settings.placementUnit);
  for (const lang of state.settings.activeLanguages) {
    const pack = getPack(lang);
    if (!pack) continue;
    for (const skill of pack.skills) {
      if (skillUnitIndex(skill.id) < start) continue;
      if (state.progress[progressKey(lang, skill.id)]) continue;
      items.push({ lang, skillId: skill.id, title: skill.title, mastery: 0, due: "", overdueDays: 0 });
      if (items.length >= limit) return items;
    }
  }
  return items;
}

export function getNextSkill(state: LearnerState) {
  const due = getDueSkills(state);
  if (due.length > 0) return { ...due[0], isReview: true };
  const fresh = getNewSkills(state, 1);
  if (fresh.length > 0) return { ...fresh[0], isReview: false };
  const lang = state.settings.activeLanguages[0];
  const firstId = placementSkillId(lang, state.settings.level, state.settings.placementUnit);  const first = firstId ? getPack(lang)?.skills.find((skill) => skill.id === firstId) : undefined;
  if (!first) return null;
  return {
    lang,
    skillId: first.id,
    title: first.title,
    mastery: 0,
    due: "",
    overdueDays: 0,
    isReview: false,
  };
}

export function languageProgress(state: LearnerState, lang: LanguageId) {
  const pack = getPack(lang);
  if (!pack || pack.skills.length === 0) return 0;
  const scores = pack.skills.map((skill) => state.progress[progressKey(lang, skill.id)]?.mastery ?? 0);
  return scores.reduce((total, score) => total + score, 0) / pack.skills.length;
}

/** Union-merge two states for a guest → existing-account upgrade. Never subtracts progress. */
export function mergeStates(current: LearnerState, incoming: LearnerState, now = new Date()): LearnerState {
  const progress: Record<string, SkillProgress> = { ...incoming.progress };
  for (const [key, candidate] of Object.entries(current.progress)) {
    const existing = progress[key];
    if (!existing) {
      progress[key] = candidate;
      continue;
    }
    const existingTime = existing.lastReviewedAt ? Date.parse(existing.lastReviewedAt) : 0;
    const candidateTime = candidate.lastReviewedAt ? Date.parse(candidate.lastReviewedAt) : 0;
    progress[key] = candidateTime > existingTime ? candidate : existing;
  }
  const activeDays = Array.from(new Set([...incoming.activeDays, ...current.activeDays])).sort().slice(-400);
  const sameDay = incoming.daily.date === current.daily.date;
  return {
    ...incoming,
    settings: {
      ...incoming.settings,
      activeLanguages: Array.from(new Set([...incoming.settings.activeLanguages, ...current.settings.activeLanguages])),
      dailyGoalXp: Math.max(incoming.settings.dailyGoalXp, current.settings.dailyGoalXp),
      level: incoming.settings.onboardingComplete ? incoming.settings.level : current.settings.level,
      onboardingComplete: incoming.settings.onboardingComplete || current.settings.onboardingComplete,
    },
    progress,
    learnedItemIds: Array.from(new Set([...(incoming.learnedItemIds ?? []), ...(current.learnedItemIds ?? [])])),
    xp: Math.max(incoming.xp, current.xp),
    freezes: Math.max(incoming.freezes, current.freezes),
    lessonsCompleted: Math.max(incoming.lessonsCompleted, current.lessonsCompleted),
    timeSpentSeconds: Math.max(incoming.timeSpentSeconds ?? 0, current.timeSpentSeconds ?? 0),
    firstLessonAt: incoming.firstLessonAt ?? current.firstLessonAt,
    activeDays,
    daily: sameDay
      ? {
          date: incoming.daily.date,
          xp: Math.max(incoming.daily.xp, current.daily.xp),
          answered: Math.max(incoming.daily.answered, current.daily.answered),
          correct: Math.max(incoming.daily.correct, current.daily.correct),
        }
      : incoming.daily,
    savedAt: now.toISOString(),
  };
}

export function sanitizeState(value: unknown): LearnerState | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<LearnerState>;
  if (candidate.version !== LEARNER_VERSION) return null;
  if (!candidate.settings || typeof candidate.settings !== "object") return null;
  if (!Array.isArray(candidate.settings.activeLanguages)) return null;
  const validLanguages = candidate.settings.activeLanguages.filter((lang): lang is LanguageId =>
    languageList.some((pack) => pack.id === lang),
  );
  const rawProgress =
    candidate.progress && typeof candidate.progress === "object" ? candidate.progress : {};
  return {
    ...createInitialState(),
    ...candidate,
    settings: {
      ...createInitialState().settings,
      ...candidate.settings,
      activeLanguages: validLanguages.length > 0 ? validLanguages : ["es"],
    },
    progress: migrateLegacyProgress(rawProgress),
    learnedItemIds: Array.isArray(candidate.learnedItemIds)
      ? Array.from(new Set(candidate.learnedItemIds.filter((id) => typeof id === "string" && id.length < 100)))
      : [],
    activeDays: Array.isArray(candidate.activeDays) ? candidate.activeDays.filter((day) => typeof day === "string") : [],
    daily: candidate.daily && typeof candidate.daily === "object" ? candidate.daily : createInitialState().daily,
  };
}

/** Rename demo-era progress keys, keeping the stronger entry when two old skills merge. */
export function migrateLegacyProgress(progress: Record<string, SkillProgress>): Record<string, SkillProgress> {
  const next: Record<string, SkillProgress> = { ...progress };
  for (const [key, entry] of Object.entries(progress)) {
    const slash = key.indexOf("/");
    if (slash <= 0) continue;
    const lang = key.slice(0, slash) as LanguageId;
    const skillId = key.slice(slash + 1);
    const mapped = legacySkillMap[lang]?.[skillId];
    if (!mapped) continue;
    const newKey = `${lang}/${mapped}`;
    const existing = next[newKey];
    if (!existing || (entry.mastery ?? 0) > (existing.mastery ?? 0)) {
      next[newKey] = { ...entry, skillId: mapped, lang };
    }
    if (newKey !== key) delete next[key];
  }
  return next;
}
