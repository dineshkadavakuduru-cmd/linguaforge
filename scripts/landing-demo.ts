/**
 * Precompute the landing-page demo exercises from the real exercise engine.
 *
 * The marketing page shows one live exercise and a "Try another" button. Building
 * these in the browser pulled the entire four-language curriculum into the first
 * load. This script bakes the first eight deterministic rounds into small JSON so
 * the page still shows real curriculum questions without the 861 KB payload.
 */
import fs from "node:fs";
import path from "node:path";
import { buildSession, type Exercise } from "@/lib/content/exercises";

const ROUNDS = 8;
const exercises: Exercise[] = [];
for (let round = 0; round < ROUNDS; round += 1) {
  const exercise = buildSession({ lang: "es", skillId: "u01-core", seed: 7 + round * 13, size: 1 })[0];
  if (!exercise) throw new Error(`Landing demo round ${round} produced no exercise.`);
  exercises.push(exercise);
}

const output = path.resolve(process.cwd(), "content", "landing-demo.json");
fs.writeFileSync(
  output,
  `${JSON.stringify({ generatedBy: "scripts/landing-demo.ts", language: "es", skillId: "u01-core", exercises }, null, 2)}\n`,
  "utf8",
);
console.log(`✓ content/landing-demo.json (${exercises.length} rounds)`);
