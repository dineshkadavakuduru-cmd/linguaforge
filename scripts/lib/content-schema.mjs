/**
 * Shape of the static curriculum and the checks that guard it.
 * The generator writes JSON; the checker reads the same JSON the app imports.
 * No runtime dependency and no network access.
 */

export const CONTENT_SCHEMA_VERSION = 2;
export const MIN_ITEMS_PER_LANGUAGE = 300;
export const MIN_ITEMS_PER_UNIT = 12;
export const MAX_ITEMS_PER_UNIT = 20;
export const KINDS = new Set(["word", "phrase", "line", "grammar"]);
export const CEFR_LEVELS = ["A1", "A2", "B1"];
export const LANGUAGES = new Set(["es", "ja", "fr", "de"]);
export const REVIEW_STATUSES = new Set(["needs-native-review", "reviewed"]);

function normalizedTarget(value) {
  return String(value)
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[\s¿?¡!.,;:。、，！？'"«»“”‘’·—–-]/g, "");
}

export function itemKey(item) {
  return normalizedTarget(item.target);
}

/** Latin words are matched on word boundaries; Japanese is matched as a substring. */
export function exampleContains(example, needle, language) {
  const haystack = String(example).toLocaleLowerCase();
  const target = String(needle).toLocaleLowerCase();
  if (!haystack || !target) return false;
  if (language === "ja") return haystack.includes(target);
  const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^\\p{L}])${escaped}([^\\p{L}]|$)`, "u").test(haystack);
}

/**
 * Validate one generated course. Returns a list of human-readable errors.
 * The checker fails the build on any error; the generator refuses to write one.
 */
export function validateCourse(course, options = {}) {
  const errors = [];
  const language = course?.language;
  const minItems = options.minItems ?? MIN_ITEMS_PER_LANGUAGE;

  if (!course || typeof course !== "object") return ["Course must be an object."];
  if (course.schemaVersion !== CONTENT_SCHEMA_VERSION) {
    errors.push(`schemaVersion must be ${CONTENT_SCHEMA_VERSION}, got ${course.schemaVersion}.`);
  }
  if (!LANGUAGES.has(language)) errors.push(`Unknown language "${language}".`);
  if (!Array.isArray(course.units) || course.units.length === 0) {
    return [...errors, "Course has no units."];
  }

  const ids = new Set();
  const targets = new Map();
  const ranks = [];
  let itemCount = 0;
  let lastCefrIndex = -1;

  course.units.forEach((unit, unitIndex) => {
    const label = `unit ${unitIndex + 1} (${unit.id ?? "missing id"})`;
    if (!unit.id || !/^u\d{2}$/.test(unit.id)) errors.push(`${label}: id must look like u01.`);
    if (unit.index !== unitIndex + 1) errors.push(`${label}: index must be ${unitIndex + 1}.`);
    if (!CEFR_LEVELS.includes(unit.cefr)) errors.push(`${label}: cefr must be A1, A2 or B1.`);
    const cefrIndex = CEFR_LEVELS.indexOf(unit.cefr);
    if (cefrIndex < lastCefrIndex) errors.push(`${label}: units are not in CEFR order.`);
    lastCefrIndex = Math.max(lastCefrIndex, cefrIndex);
    if (!unit.title?.trim()) errors.push(`${label}: missing title.`);
    if (!unit.summary?.trim()) errors.push(`${label}: missing summary.`);
    if (!Array.isArray(unit.items)) {
      errors.push(`${label}: items must be an array.`);
      return;
    }
    if (unit.items.length < MIN_ITEMS_PER_UNIT || unit.items.length > MAX_ITEMS_PER_UNIT) {
      errors.push(`${label}: has ${unit.items.length} items, expected ${MIN_ITEMS_PER_UNIT}–${MAX_ITEMS_PER_UNIT}.`);
    }
    if (!Array.isArray(unit.skills) || unit.skills.length < 2) {
      errors.push(`${label}: needs at least two skills.`);
    }

    const unitItemIds = new Set(unit.items.map((item) => item.id));
    const assigned = new Map();

    unit.items.forEach((item, itemIndex) => {
      const where = `${label} item ${itemIndex + 1} (${item.id ?? "missing id"})`;
      if (!item.id || !/^[a-z]{2}-u\d{2}-\d{2}$/.test(item.id)) {
        errors.push(`${where}: id must look like es-u01-01.`);
      } else if (ids.has(item.id)) {
        errors.push(`${where}: duplicate id.`);
      }
      ids.add(item.id);
      if (!KINDS.has(item.kind)) errors.push(`${where}: unknown kind "${item.kind}".`);
      if (!item.target?.trim()) errors.push(`${where}: empty target.`);
      if (!item.en?.trim()) errors.push(`${where}: empty English translation.`);
      if (!item.example?.trim()) errors.push(`${where}: empty example sentence.`);
      if (!item.exampleEn?.trim()) errors.push(`${where}: empty example translation.`);
      if (!item.audioText?.trim()) errors.push(`${where}: empty audioText.`);
      if (!CEFR_LEVELS.includes(item.difficulty)) errors.push(`${where}: bad difficulty.`);
      else if (item.difficulty !== unit.cefr) errors.push(`${where}: difficulty ${item.difficulty} does not match unit ${unit.cefr}.`);
      if (!Array.isArray(item.tags) || !item.tags.includes(unit.id)) errors.push(`${where}: tags must include the unit id.`);
      if (!REVIEW_STATUSES.has(item.reviewStatus)) errors.push(`${where}: bad reviewStatus.`);
      if (!item.source?.trim()) errors.push(`${where}: missing source.`);
      if (language === "ja" && !item.romanization?.trim()) errors.push(`${where}: Japanese item needs romanization.`);
      if (typeof item.courseOrder !== "number" || !Number.isInteger(item.courseOrder)) {
        errors.push(`${where}: courseOrder must be an integer.`);
      } else {
        ranks.push(item.courseOrder);
      }
      if (item.corpusRank !== null && (!Number.isInteger(item.corpusRank) || item.corpusRank < 1)) {
        errors.push(`${where}: corpusRank must be null or a positive integer.`);
      }
      if (item.kind === "word" && item.target?.trim() && item.example?.trim()) {
        if (normalizedTarget(item.example) === normalizedTarget(item.target)) {
          errors.push(`${where}: a word needs an example that uses it, not the word alone.`);
        } else if (!exampleContains(item.example, item.target, language)) {
          errors.push(`${where}: example does not contain "${item.target}".`);
        }
      }
      if (item.kind === "grammar" && !item.note?.trim()) errors.push(`${where}: grammar item needs a note.`);

      const key = itemKey(item);
      if (targets.has(key)) errors.push(`${where}: duplicate target "${item.target}" (also ${targets.get(key)}).`);
      else targets.set(key, item.id);
      itemCount += 1;
    });

    for (const skill of unit.skills ?? []) {
      if (!skill.id?.startsWith(`${unit.id}-`)) errors.push(`${label}: skill id "${skill.id}" must start with ${unit.id}-.`);
      if (!skill.title?.trim()) errors.push(`${label}: skill "${skill.id}" has no title.`);
      if (!skill.summary?.trim()) errors.push(`${label}: skill "${skill.id}" has no summary.`);
      if (!Array.isArray(skill.itemIds) || skill.itemIds.length === 0) {
        errors.push(`${label}: skill "${skill.id}" has no itemIds.`);
        continue;
      }
      for (const itemId of skill.itemIds) {
        if (!unitItemIds.has(itemId)) errors.push(`${label}: skill "${skill.id}" references unknown item ${itemId}.`);
        if (assigned.has(itemId)) errors.push(`${label}: item ${itemId} is in two skills.`);
        assigned.set(itemId, skill.id);
      }
    }
    for (const item of unit.items) {
      if (!assigned.has(item.id)) errors.push(`${label}: item ${item.id} is not in any skill.`);
    }
  });

  if (itemCount < minItems) errors.push(`Only ${itemCount} items; the floor is ${minItems}.`);
  const sorted = [...ranks].sort((a, b) => a - b);
  for (let index = 0; index < sorted.length; index += 1) {
    if (sorted[index] !== index + 1) {
      errors.push(`courseOrder must run 1..${ranks.length} without gaps or repeats.`);
      break;
    }
  }
  return errors;
}

export function summarize(course) {
  const units = course.units.length;
  const items = course.units.reduce((total, unit) => total + unit.items.length, 0);
  const skills = course.units.reduce((total, unit) => total + unit.skills.length, 0);
  const review = course.units.reduce(
    (total, unit) => total + unit.items.filter((item) => item.reviewStatus === "needs-native-review").length,
    0,
  );
  return { units, skills, items, review };
}
