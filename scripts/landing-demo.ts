/**
 * Precompute the landing-page demo exercises from the real exercise engine.
 *
 * The marketing page shows one live exercise and a "Try another" button. Building
 * these in the browser pulled the entire four-language curriculum into the first
 * load. This script bakes eight deterministic rounds into small JSON so the page
 * still shows real curriculum questions without the 559 KB payload.
 *
 * Only `choice` exercises are kept: the marketing card renders answer buttons, and
 * a session's phrase/kind are chosen by index, so a one-exercise session would
 * always be the same question. Two exercises per skill, four skills, one seed each.
 */
import fs from "node:fs";
import path from "node:path";
import { buildSession, type Exercise } from "@/lib/content/exercises";

const SKILLS = ["u01-core", "u01-use", "u02-core", "u02-use"];
const PER_SKILL = 2;
const ROUNDS = SKILLS.length * PER_SKILL;

const exercises: Exercise[] = [];
const seen = new Set<string>();

for (let index = 0; index < SKILLS.length; index += 1) {
  const skillId = SKILLS[index];
  // size 5 exposes the two `choice` slots in the engine's kind sequence.
  const session = buildSession({ lang: "es", skillId, seed: 7 + index * 131, size: 5 });
  const choices = session.filter((exercise) => exercise.kind === "choice" && exercise.options?.length);
  let added = 0;
  for (const exercise of choices) {
    if (added >= PER_SKILL) break;
    const fingerprint = `${exercise.prompt}|${exercise.answer}`;
    if (seen.has(fingerprint)) continue;
    seen.add(fingerprint);
    exercises.push(exercise);
    added += 1;
  }
}

if (exercises.length < ROUNDS) {
  throw new Error(`Landing demo produced ${exercises.length} distinct exercises, expected ${ROUNDS}.`);
}

const output = path.resolve(process.cwd(), "content", "landing-demo.json");
fs.writeFileSync(
  output,
  `${JSON.stringify({ generatedBy: "scripts/landing-demo.ts", language: "es", exercises }, null, 2)}\n`,
  "utf8",
);
console.log(`✓ content/landing-demo.json (${exercises.length} distinct choice exercises)`);
