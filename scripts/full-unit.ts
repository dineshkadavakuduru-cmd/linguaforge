// Correct-answer full-unit E2E; unlike smoke, never fabricates mastery.
// Usage: npx tsx scripts/full-unit.ts [baseUrl]
import { chromium } from "playwright-core";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import { buildSession } from "../lib/content/exercises";
import { getPack } from "../lib/content/packs";

const base = process.argv[2] || "http://localhost:3002";
const executablePath = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].find(existsSync);
assert(executablePath, "Chrome or Edge required");

function seedFor(value: string) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
  return hash >>> 0;
}

async function main() {
  const browser = await chromium.launch({ executablePath, headless: true });
  try {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    await page.goto(base);
    await page.getByRole("button", { name: /continue as guest/i }).first().click();
    await page.waitForURL("**/onboarding");
    await page.getByRole("button", { name: /^continue$/i }).click();
    await page.getByRole("radio", { name: /i know a little/i }).click();
    await page.getByRole("button", { name: /check my level/i }).click();
    for (const [index, unit] of Array.from([1, 3, 5, 8, 11, 15].entries())) {
      const skillId = getPack("es")!.units[unit - 1].skills[0].id;
      const question = buildSession({ lang: "es", skillId, size: 1, seed: 4100 + index * 97 })[0];
      await page.locator('[aria-label="Answer options"]').getByRole("button", { name: question.answer, exact: true }).click();
      await page.getByRole("button", { name: index < 5 ? "Next question" : "Start at unit 15", exact: true }).click();
    }
    await page.getByRole("button", { name: /start learning/i }).click();
    await page.waitForURL("**/dashboard");

    for (const skillId of ["u01-core", "u01-use"]) {
      const exercises = buildSession({ lang: "es", skillId, seed: seedFor(`es:${skillId}`), size: 8 });
      await page.goto(`${base}/learn/es/${skillId}`);
      await page.getByRole("progressbar", { name: /lesson progress/i }).waitFor();
      for (const exercise of exercises) {
        if (exercise.kind === "choice") {
          const options = page.locator('[aria-label="Answer choices"] button');
          const texts = await options.allTextContents();
          const index = texts.findIndex((text) => text.trim().endsWith(exercise.answer));
          assert(index >= 0, `Answer option missing: ${exercise.id}`);
          await options.nth(index).click();
        } else if (exercise.kind === "translate" || exercise.kind === "listen") {
          await page.locator("main form input").fill(exercise.answer);
          await page.getByRole("button", { name: /^check/i }).click();
        } else if (exercise.kind === "wordbank") {
          for (const token of exercise.answer.split(/\s+/)) {
            await page.locator('[aria-label="Word bank"]').getByRole("button", { name: token, exact: true }).first().click();
          }
          await page.getByRole("button", { name: /^check$/i }).click();
        } else if (exercise.kind === "speak") {
          await page.keyboard.press("Enter");
          await page.keyboard.press("1");
        } else {
          for (let i = 0; i < (exercise.pairs?.length ?? 0); i++) {
            await page.keyboard.press(String.fromCharCode(97 + i));
            await page.keyboard.press(String(i + 1));
          }
        }
        await page.getByRole("button", { name: /^continue/i }).last().click();
      }
      await page.getByText(/that was clean/i).first().waitFor();
    }
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("linguaforge.learner.v1.local-guest") || "null"));
    assert.equal(stored.lessonsCompleted, 2);
    assert.equal(stored.settings.placementUnit, 15);
    for (const skillId of ["u01-core", "u01-use"]) {
      assert.equal(stored.progress[`es/${skillId}`].correct, 8);
      assert(stored.progress[`es/${skillId}`].mastery >= 0.75);
    }
    await page.goto(`${base}/course/es`);
    await page.getByText("Completed", { exact: true }).first().waitFor();
    await page.getByText("You are here", { exact: true }).first().waitFor();
    assert.deepEqual(errors, []);
    console.log("PASS: placement 6/6 sets unit 15; unit 01 core + use, 16/16 correct, persisted mastery and completed path; zero console errors.");
  } finally {
    await browser.close();
  }
}
main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
