#!/usr/bin/env node
/**
 * Strict check of the committed curriculum JSON — the same files the app imports.
 * Fails on schema errors, duplicates, missing fields, empty translations, short
 * units, a low item count, or non-contiguous frequency ranks.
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
if (failed) {
  console.error("\ncontent:check failed. Fix the source, then re-run content:generate.");
  process.exit(1);
}
console.log("\ncontent:check passed.");
