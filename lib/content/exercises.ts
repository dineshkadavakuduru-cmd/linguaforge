import {
  getNextSkillId,
  getPack,
  getSkill,
  languageList,
  type LanguageId,
  type LanguagePack,
  type Phrase,
  type Skill,
} from "@/lib/content/packs";

export type ExerciseKind = "choice" | "translate" | "wordbank" | "listen" | "speak" | "match";

export interface MatchPair {
  en: string;
  target: string;
}

export interface Exercise {
  id: string;
  lang: LanguageId;
  skillId: string;
  /** Static curriculum items actually tested, never distractors. */
  itemIds?: string[];
  kind: ExerciseKind;
  prompt: string;
  detail?: string;
  answer: string;
  accepted: string[];
  options?: string[];
  tokens?: string[];
  pairs?: MatchPair[];
  audioText?: string;
  romanization?: string;
  /** Which language the typed answer uses. Drives the input hint. */
  answerLanguage?: "target" | "en";
  explanation: string;
}

function hashString(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  return copy;
}

function unique<T>(items: T[]) {
  return Array.from(new Set(items));
}

function pickDistractors(pack: LanguagePack, phrase: Phrase, count: number, random: () => number, mode: "target" | "en") {
  const pool = pack.skills
    .flatMap((skill) => skill.phrases)
    .filter((candidate) => candidate.target !== phrase.target)
    .map((candidate) => (mode === "target" ? candidate.target : candidate.en));
  return shuffle(unique(pool), random).slice(0, count);
}

function targetAccepted(phrase: Phrase) {
  return unique([phrase.target, phrase.romanization].filter((value): value is string => Boolean(value)));
}

/** Diacritics are optional for typed answers; punctuation and casing are ignored. */
export function normalizeAnswer(value: string) {
  return value
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[¿?¡!.,;:。、，！？'"«»“”‘’]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function isAnswerCorrect(exercise: Exercise, response: string) {
  const normalized = normalizeAnswer(response);
  if (!normalized) return false;
  return exercise.accepted.some((answer) => normalizeAnswer(answer) === normalized);
}

function makeChoice(pack: LanguagePack, skill: Skill, phrase: Phrase, random: () => number, index: number): Exercise {
  const askTarget = index % 2 === 0;
  const answer = askTarget ? phrase.target : phrase.en;
  const distractors = pickDistractors(pack, phrase, 3, random, askTarget ? "target" : "en");
  const options = shuffle([answer, ...distractors], random);
  return {
    id: `${pack.id}-${skill.id}-choice-${index}-${hashString(phrase.target) % 997}`,
    lang: pack.id,
    skillId: skill.id,
    kind: "choice",
    prompt: askTarget ? `How do you say “${phrase.en}” in ${pack.name}?` : `What does “${phrase.target}” mean?`,
    detail: askTarget ? undefined : phrase.romanization,
    answer,
    accepted: [answer],
    options,
    audioText: phrase.target,
    romanization: phrase.romanization,
    explanation: phrase.note,
  };
}

function makeTranslate(pack: LanguagePack, skill: Skill, phrase: Phrase, index: number): Exercise {
  return {
    id: `${pack.id}-${skill.id}-translate-${index}-${hashString(phrase.en) % 997}`,
    lang: pack.id,
    skillId: skill.id,
    kind: "translate",
    prompt: `Write this in ${pack.name}`,
    detail: phrase.en,
    answer: phrase.target,
    accepted: targetAccepted(phrase),
    answerLanguage: "target",
    audioText: phrase.target,
    romanization: phrase.romanization,
    explanation: phrase.note,
  };
}

function makeReverseTranslate(pack: LanguagePack, skill: Skill, phrase: Phrase, index: number): Exercise {
  return {
    id: `${pack.id}-${skill.id}-reverse-${index}-${hashString(phrase.target) % 997}`,
    lang: pack.id,
    skillId: skill.id,
    kind: "translate",
    prompt: "What does this mean in English?",
    detail: phrase.target,
    answer: phrase.en,
    accepted: [phrase.en],
    answerLanguage: "en",
    audioText: phrase.target,
    romanization: phrase.romanization,
    explanation: phrase.note,
  };
}

function makeWordbank(pack: LanguagePack, skill: Skill, phrase: Phrase, random: () => number, index: number): Exercise {
  const words = phrase.target.split(/\s+/).filter(Boolean);
  const extras = shuffle(
    unique(
      pack.skills
        .flatMap((candidate) => candidate.phrases)
        .filter((candidate) => candidate.target !== phrase.target)
        .flatMap((candidate) => candidate.target.split(/\s+/)),
    ),
    random,
  )
    .filter((word) => !words.includes(word))
    .slice(0, 2);
  return {
    id: `${pack.id}-${skill.id}-bank-${index}-${hashString(phrase.target) % 997}`,
    lang: pack.id,
    skillId: skill.id,
    kind: "wordbank",
    prompt: "Build the sentence",
    detail: phrase.en,
    answer: phrase.target,
    accepted: [phrase.target, phrase.romanization].filter((value): value is string => Boolean(value)),
    tokens: shuffle([...words, ...extras], random),
    audioText: phrase.target,
    romanization: phrase.romanization,
    explanation: phrase.note,
  };
}

function makeListen(pack: LanguagePack, skill: Skill, phrase: Phrase, index: number): Exercise {
  const expectsRomanization = pack.romanized && Boolean(phrase.romanization);
  return {
    id: `${pack.id}-${skill.id}-listen-${index}-${hashString(phrase.target) % 997}`,
    lang: pack.id,
    skillId: skill.id,
    kind: "listen",
    prompt: "Listen, then type what you hear",
    detail: expectsRomanization ? "Type the romaji." : undefined,
    answer: expectsRomanization ? (phrase.romanization as string) : phrase.target,
    accepted: expectsRomanization ? [phrase.romanization as string] : targetAccepted(phrase),
    audioText: phrase.target,
    romanization: phrase.romanization,
    explanation: phrase.note,
  };
}

function makeSpeak(pack: LanguagePack, skill: Skill, phrase: Phrase, index: number): Exercise {
  return {
    id: `${pack.id}-${skill.id}-speak-${index}-${hashString(phrase.target) % 997}`,
    lang: pack.id,
    skillId: skill.id,
    kind: "speak",
    prompt: "Say it out loud",
    detail: phrase.en,
    answer: phrase.target,
    accepted: targetAccepted(phrase),
    audioText: phrase.target,
    romanization: phrase.romanization,
    explanation: phrase.note,
  };
}

function makeMatch(pack: LanguagePack, skill: Skill, phrases: Phrase[], random: () => number, index: number): Exercise {
  const pairs = shuffle(phrases, random)
    .slice(0, 4)
    .map((phrase) => ({ en: phrase.en, target: phrase.target }));
  return {
    id: `${pack.id}-${skill.id}-match-${index}-${hashString(pairs.map((pair) => pair.target).join("|")) % 997}`,
    lang: pack.id,
    skillId: skill.id,
    kind: "match",
    prompt: "Match each meaning to its phrase",
    answer: pairs.map((pair) => pair.target).join(" | "),
    accepted: pairs.map((pair) => pair.target),
    pairs,
    explanation: "Matching forces you to distinguish similar phrases, not just recognise one in isolation.",
  };
}

const sequence: ExerciseKind[] = ["choice", "translate", "wordbank", "listen", "choice", "speak", "translate", "match"];

/**
 * Build a deterministic session. The same seed always yields the same exercises, which
 * keeps server rendering, offline retries, and tests predictable.
 */
export function buildSession(options: {
  lang: string;
  skillId: string;
  seed?: number;
  size?: number;
}): Exercise[] {
  const pack = getPack(options.lang);
  const skill = getSkill(options.lang, options.skillId);
  if (!pack || !skill) return [];
  const size = options.size ?? 8;
  const seed = options.seed ?? hashString(`${options.lang}:${options.skillId}:${new Date().toISOString().slice(0, 10)}`);
  const random = mulberry32(seed);
  const exercises: Exercise[] = [];
  const phrases = skill.phrases;

  for (let index = 0; index < size; index += 1) {
    const phrase = phrases[index % phrases.length];
    let kind = sequence[index % sequence.length];
    if (pack.romanized && kind === "translate") {
      // English→kana typing is unfair at A1; listening already covers production in romaji.
      kind = "choice";
    }
    if (kind === "wordbank" && phrase.target.split(/\s+/).filter(Boolean).length < 2) {
      // A one-token sentence is not a word bank; ask for recognition instead.
      kind = "choice";
    }
    if (kind === "match") {
      exercises.push(makeMatch(pack, skill, phrases, random, index));
    } else if (kind === "translate") {
      exercises.push(index % 2 === 0 ? makeTranslate(pack, skill, phrase, index) : makeReverseTranslate(pack, skill, phrase, index));
    } else if (kind === "wordbank") {
      exercises.push(makeWordbank(pack, skill, phrase, random, index));
    } else if (kind === "listen") {
      exercises.push(makeListen(pack, skill, phrase, index));
    } else if (kind === "speak") {
      exercises.push(makeSpeak(pack, skill, phrase, index));
    } else {
      exercises.push(makeChoice(pack, skill, phrase, random, index));
    }
  }
  return exercises.map((exercise, index) => ({
    ...exercise,
    itemIds: exercise.kind === "match"
      ? phrases.filter((phrase) => exercise.pairs?.some((pair) => pair.target === phrase.target))
          .flatMap((phrase) => phrase.itemId ? [phrase.itemId] : [])
      : phrases[index % phrases.length].itemId ? [phrases[index % phrases.length].itemId!] : [],
  }));
}

/** One-shot exercise for the landing hero. Fixed seed so server and client agree. */
export function getDemoExercise(lang: string = "es", skillId?: string) {
  const pack = getPack(lang);
  const skill = skillId ? getSkill(lang, skillId) : pack?.skills[0];
  if (!pack || !skill) return null;
  return buildSession({ lang, skillId: skill.id, seed: 7, size: 1 })[0];
}

/**
 * A review that also introduces the next unseen skill. Half the questions keep the
 * due material alive; half move the course forward. Each exercise keeps its own
 * skillId, so FSRS schedules the two skills independently.
 */
export function buildMixedSession(options: {
  lang: string;
  skillId: string;
  seed?: number;
  size?: number;
}): Exercise[] {
  const size = options.size ?? 8;
  const seed = options.seed ?? hashString(`${options.lang}:${options.skillId}:mix`);
  const nextId = getNextSkillId(options.lang, options.skillId);
  if (!nextId || nextId === options.skillId) {
    return buildSession({ ...options, size });
  }
  const dueSize = Math.ceil(size / 2);
  const freshSize = size - dueSize;
  const due = buildSession({ lang: options.lang, skillId: options.skillId, size: dueSize, seed });
  const fresh = buildSession({ lang: options.lang, skillId: nextId, size: freshSize, seed: seed + 104_729 });
  const mixed: Exercise[] = [];
  for (let index = 0; index < Math.max(due.length, fresh.length); index += 1) {
    if (due[index]) mixed.push(due[index]);
    if (fresh[index]) mixed.push(fresh[index]);
  }
  return mixed.slice(0, size);
}

export function allSkills(lang: string) {
  return getPack(lang)?.skills ?? [];
}

export function languageSummary() {
  return languageList.map((pack) => ({
    id: pack.id,
    name: pack.name,
    nativeName: pack.nativeName,
    code: pack.code,
    tagline: pack.tagline,
    level: pack.skills[0]?.level ?? "A1",
    skillCount: pack.skills.length,
    phraseCount: pack.skills.reduce((sum, skill) => sum + skill.phrases.length, 0),
  }));
}
