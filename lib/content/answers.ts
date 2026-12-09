/**
 * Answer grading, kept free of curriculum imports so the lesson screen can check
 * an answer without loading the compiled courses.
 */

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

export function isAnswerCorrect(exercise: { accepted: string[] }, response: string) {
  const normalized = normalizeAnswer(response);
  if (!normalized) return false;
  return exercise.accepted.some((answer) => normalizeAnswer(answer) === normalized);
}
