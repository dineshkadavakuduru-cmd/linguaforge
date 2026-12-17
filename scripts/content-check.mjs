#!/usr/bin/env node
/**
 * Strict check of the committed curriculum JSON — the same files the app imports.
 * Fails on schema errors, duplicates, missing fields, empty translations, short
 * units, a non-contiguous course order, or a corpus rank that disagrees with the
 * committed frequency mapping.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MIN_ITEMS_PER_LANGUAGE, summarize, validateCourse } from "./lib/content-schema.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(root, "content", "curriculum");
const languages = ["es", "ja", "fr", "de"];
const sourceDir = path.join(root, "content", "source");
let failed = false;
let totalItems = 0;

for (const language of languages) {
  const file = path.join(dir, `${language}.json`);
  const source = path.join(sourceDir, `${language}.txt`);
  if (!fs.existsSync(file)) {
    console.error(`✗ ${language}: missing ${path.relative(root, file)} — run npm run content:generate`);
    failed = true;
    continue;
  }
  if (!fs.existsSync(source)) {
    console.error(`✗ ${language}: missing source ${path.relative(root, source)}`);
    failed = true;
  }
  let course;
  try {
    course = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    console.error(`✗ ${language}: invalid JSON — ${error.message}`);
    failed = true;
    continue;
  }
  const errors = validateCourse(course, { minItems: MIN_ITEMS_PER_LANGUAGE });
  if (course.language !== language) errors.unshift(`language field is "${course.language}", expected "${language}".`);
  if (errors.length) {
    failed = true;
    console.error(`✗ ${language}: ${errors.length} problem(s)`);
    for (const error of errors) console.error(`  - ${error}`);
    continue;
  }
  const stats = summarize(course);
  totalItems += stats.items;
  console.log(
    `✓ ${language}: ${stats.units} units, ${stats.skills} skills, ${stats.items} items, ${stats.review} flagged`,
  );
}

if (totalItems) console.log(`  ${totalItems} items across ${languages.length} languages.`);

// The lightweight catalog and precomputed landing demo must match the curriculum
// they were generated from. This catches a stale catalog or a demo answer that no
// longer appears in its options.
const catalogFile = path.join(root, "content", "catalog.json");
const demoFile = path.join(root, "content", "landing-demo.json");
try {
  const catalog = JSON.parse(fs.readFileSync(catalogFile, "utf8"));
  let expectedCorpus = 0;
  let expectedSkills = 0;
  for (const language of languages) {
    const course = JSON.parse(fs.readFileSync(path.join(dir, `${language}.json`), "utf8"));
    const byId = new Map(course.units.flatMap((unit) => unit.items.map((item) => [item.id, item])));
    const expectedSkillList = [];
    for (const unit of course.units) {
      for (const skill of unit.skills) {
        expectedSkills += 1;
        expectedSkillList.push({
          id: skill.id,
          title: `${unit.title}: ${skill.title}`,
          level: unit.cefr,
          unitId: unit.id,
        });
        for (const itemId of skill.itemIds) {
          if (byId.get(itemId)?.kind !== "grammar") expectedCorpus += 1;
        }
      }
    }
    // Order matters: the learner picks the next skill by walking this list.
    const actual = catalog.languages?.[language];
    if (!actual) throw new Error(`catalog is missing ${language}`);
    const actualIds = (actual.skills ?? []).map((skill) => `${skill.id}|${skill.title}|${skill.level}|${skill.unitId}`);
    const expectedIds = expectedSkillList.map((skill) => `${skill.id}|${skill.title}|${skill.level}|${skill.unitId}`);
    if (actualIds.join("\n") !== expectedIds.join("\n")) {
      throw new Error(`catalog ${language} skills drifted from content/curriculum/${language}.json`);
    }
    if (actual.sample && ![...byId.values()].some((item) => item.kind !== "grammar" && item.target === actual.sample.target)) {
      throw new Error(`catalog ${language} sample is not a real curriculum item`);
    }
  }
  if (catalog.corpusSize !== expectedCorpus) {
    throw new Error(`catalog corpusSize is ${catalog.corpusSize}, expected ${expectedCorpus}`);
  }
  const catalogSkills = Object.values(catalog.languages).reduce((sum, entry) => sum + entry.skills.length, 0);
  if (catalogSkills !== expectedSkills) {
    throw new Error(`catalog has ${catalogSkills} skills, expected ${expectedSkills}`);
  }
  console.log(`✓ content/catalog.json: corpus ${catalog.corpusSize}, ${catalogSkills} skills`);

  const demo = JSON.parse(fs.readFileSync(demoFile, "utf8"));
  const es = JSON.parse(fs.readFileSync(path.join(dir, "es.json"), "utf8"));
  const esItemIds = new Set(es.units.flatMap((unit) => unit.items.map((item) => item.id)));
  if (!Array.isArray(demo.exercises) || demo.exercises.length === 0) throw new Error("landing demo has no exercises");
  const demoKeys = new Set();
  for (const exercise of demo.exercises) {
    if (exercise.kind !== "choice") throw new Error(`landing demo ${exercise.id}: the marketing card only renders choice exercises`);
    if (!Array.isArray(exercise.options) || !exercise.options.includes(exercise.answer)) {
      throw new Error(`landing demo ${exercise.id}: answer is not one of the options`);
    }
    if (!Array.isArray(exercise.itemIds) || exercise.itemIds.some((itemId) => !esItemIds.has(itemId))) {
      throw new Error(`landing demo ${exercise.id}: unknown item id`);
    }
    const fingerprint = `${exercise.prompt}|${exercise.answer}`;
    if (demoKeys.has(fingerprint)) throw new Error(`landing demo repeats ${JSON.stringify(exercise.prompt)}`);
    demoKeys.add(fingerprint);
  }
  console.log(`✓ content/landing-demo.json: ${demo.exercises.length} distinct real exercises`);
} catch (error) {
  failed = true;
  console.error(`✗ generated catalog/demo: ${error.message}`);
  console.error("  Run npm run content:generate to rebuild them.");
}

// Corpus ranks are derived from an openly licensed list, never hand-edited. If the
// mapping and the compiled JSON disagree, one of them is stale.
try {
  const freqDir = path.join(root, "content", "frequency");
  let rankedTotal = 0;
  let quizzableTotal = 0;
  for (const language of languages) {
    const file = path.join(freqDir, `${language}.json`);
    if (!fs.existsSync(file)) throw new Error(`missing content/frequency/${language}.json; run npm run content:frequency`);
    const mapping = JSON.parse(fs.readFileSync(file, "utf8"));
    const course = JSON.parse(fs.readFileSync(path.join(dir, `${language}.json`), "utf8"));
    const items = course.units.flatMap((unit) => unit.items);
    const quizzable = items.filter((item) => item.kind !== "grammar");
    quizzableTotal += quizzable.length;
    if (mapping.unavailable) {
      const ranked = items.filter((item) => item.corpusRank !== null);
      if (ranked.length) throw new Error(`${language}: ${ranked.length} items have a corpusRank although no list applies`);
      console.log(`- ${language}: course order only (${mapping.unavailable})`);
      continue;
    }
    for (const item of quizzable) {
      const expected = mapping.items?.[item.id] ?? null;
      if (item.corpusRank !== expected) {
        throw new Error(`${language} ${item.id}: corpusRank is ${item.corpusRank} but the mapping says ${expected}; run content:generate`);
      }
      if (item.corpusRank !== null) rankedTotal += 1;
    }
    const coverage = quizzable.filter((item) => item.corpusRank !== null).length / quizzable.length;
    if (coverage < 0.85) throw new Error(`${language}: only ${(coverage * 100).toFixed(1)}% of items have a corpus rank`);
  }
  console.log(`✓ corpus ranks: ${rankedTotal}/${quizzableTotal} quizzable items ranked, rest explicitly null`);
} catch (error) {
  failed = true;
  console.error(`✗ frequency mapping: ${error.message}`);
}

if (failed) {
  console.error("\ncontent:check failed. Fix the source, then re-run content:generate.");
  process.exit(1);
}
console.log("\ncontent:check passed.");
