#!/usr/bin/env node
/** Print flagged curriculum items as a review checklist: npm run content:review -- es */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const languages = ["es", "ja", "fr", "de"];
const language = process.argv[2];
if (!language || !languages.includes(language)) {
  console.error(`Usage: npm run content:review -- <${languages.join("|")}>`);
  process.exit(1);
}
const file = path.join(root, "content", "curriculum", `${language}.json`);
if (!fs.existsSync(file)) {
  console.error(`Missing ${file}. Run npm run content:generate.`);
  process.exit(1);
}
const course = JSON.parse(fs.readFileSync(file, "utf8"));
let count = 0;
for (const unit of course.units) {
  const flagged = unit.items.filter((item) => item.reviewStatus === "needs-native-review");
  if (!flagged.length) continue;
  console.log(`\n## ${unit.id} ${unit.title} (${unit.cefr}) — ${flagged.length} items`);
  for (const item of flagged) {
    count += 1;
    console.log(
      `- [ ] ${item.id} [${item.kind}] ${item.target}${item.romanization ? ` (${item.romanization})` : ""} = ${item.en}`,
    );
    console.log(`      example: ${item.example} = ${item.exampleEn}`);
    console.log(`      note: ${item.note}`);
  }
}
console.log(`\n${count} flagged items in ${language}.`);
