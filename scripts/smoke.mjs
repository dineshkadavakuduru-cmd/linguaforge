// End-to-end smoke of the guest learning flow in a real browser.
// Usage: node scripts/smoke.mjs [baseUrl]
import { chromium } from "playwright-core";
import { existsSync } from "node:fs";

const baseUrl = process.argv[2] || "http://localhost:3002";
const candidates = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
];
const executablePath = candidates.find((candidate) => existsSync(candidate));
if (!executablePath) throw new Error("Chrome or Edge is required.");

const browser = await chromium.launch({ executablePath, headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
const page = await context.newPage();
const errors = [];
page.on("console", (message) => {
  if (message.type() === "error") errors.push(`console: ${message.text()}`);
});
page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));

const result = { steps: [], errors };
async function step(name, fn) {
  try {
    await fn();
    result.steps.push({ name, ok: true });
  } catch (error) {
    result.steps.push({ name, ok: false, error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
}

/** Answer whatever stage is on screen. Wrong answers are fine; we are testing flow. */
async function answerCurrentExercise() {
  const badge = await page.locator("main span.rounded-full").first().innerText().catch(() => "");
  const kind = badge.trim();

  if (kind === "Choose the answer") {
    await page.locator('[aria-label="Answer choices"] button').first().click();
  } else if (kind === "Write it" || kind === "Dictation") {
    await page.locator('main form input').first().fill("hola");
    await page.getByRole("button", { name: /^check/i }).click();
  } else if (kind === "Build the sentence") {
    const bank = page.locator('[aria-label="Word bank"] button');
    await bank.first().click();
    await page.getByRole("button", { name: /^check$/i }).click();
  } else if (kind === "Speaking") {
    await page.getByRole("button", { name: /i said it/i }).click();
    await page.getByRole("button", { name: /i got it/i }).click();
  } else if (kind === "Matching") {
    const count = await page.locator("div.grid.grid-cols-2 > div").first().locator("button").count();
    for (let index = 0; index < count; index += 1) {
      await page.keyboard.press(String.fromCharCode(97 + index));
      await page.keyboard.press(String(index + 1));
      await page.waitForTimeout(60);
    }
  } else {
    throw new Error(`Unknown exercise: "${kind}" — ${await page.locator("main").innerText()}`);
  }

  const cont = page.getByRole("button", { name: /^continue/i });
  await cont.last().waitFor({ timeout: 8000 });
  await cont.last().click();
}

async function completeLesson(lang, skillId) {
  await page.goto(`${baseUrl}/learn/${lang}/${skillId}`, { waitUntil: "networkidle" });
  await page.getByRole("progressbar", { name: /lesson progress/i }).waitFor();
  for (let index = 0; index < 8; index += 1) {
    if (await page.getByText(/session complete|that was clean/i).count()) break;
    await answerCurrentExercise();
  }
  await page.getByText(/session complete|that was clean/i).first().waitFor({ timeout: 10_000 });
}

try {
  await step("landing loads with a live exercise", async () => {
    await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1600);
    await page.getByText("Live demo").waitFor({ timeout: 10_000 });
  });

  await step("landing exercise gives instant feedback", async () => {
    const firstOption = page.locator('[aria-label="Answer choices"] button').first();
    await firstOption.click();
    await page.getByText(/Correct — that is exactly right|Not quite\. The answer is/).waitFor({ timeout: 5000 });
  });

  await step("guest starts from the landing header", async () => {
    await page.getByRole("button", { name: /continue as guest/i }).first().click();
    await page.waitForURL("**/onboarding", { timeout: 15_000 });
    await page.getByRole("heading", { name: /what do you want to speak/i }).waitFor();
  });

  await step("onboarding opens placement and exercises its skip fallback to unit 05", async () => {
    await page.getByRole("button", { name: /japanese/i }).click();
    await page.getByRole("button", { name: /^continue$/i }).click();
    await page.getByRole("heading", { name: /where should we begin/i }).waitFor();
    await page.getByRole("radio", { name: /i know a little/i }).click();
    await page.getByRole("button", { name: /check my level/i }).click();
    await page.getByRole("heading", { name: /six quick questions/i }).waitFor();
    await page.getByRole("button", { name: /skip the check and start at unit 05/i }).click();
    await page.getByRole("heading", { name: /how much is realistic/i }).waitFor();
    await page.getByRole("radio", { name: /steady/i }).click();
    await page.getByLabel(/what should we call you/i).fill("Smoke");
    await page.getByRole("button", { name: /start learning/i }).click();
    await page.waitForURL("**/dashboard", { timeout: 15_000 });
    await page.getByRole("heading", { name: /ready, smoke|good work, smoke/i }).waitFor();
  });

  await step("dashboard offers the placement lesson", async () => {
    await page.getByText(/your courses/i).waitFor();
    await page.getByRole("link", { name: /start (lesson|review)/i }).first().click();
    await page.waitForURL("**/learn/**", { timeout: 15_000 });
    await page.getByRole("progressbar", { name: /lesson progress/i }).waitFor();
    if (!page.url().includes("/u05-core")) throw new Error(`Expected unit 05 core, got ${page.url()}`);
  });

  await step("unit 05 core lesson completes", async () => {
    for (let index = 0; index < 8; index += 1) {
      if (await page.getByText(/session complete|that was clean/i).count()) break;
      await answerCurrentExercise();
    }
    await page.getByText(/session complete|that was clean/i).first().waitFor({ timeout: 10_000 });
  });

  await step("unit 05 use lesson completes (full unit end to end)", async () => {
    await completeLesson("es", "u05-use");
    const stored = await page.evaluate(() => window.localStorage.getItem("linguaforge.learner.v1.local-guest"));
    const parsed = JSON.parse(stored);
    for (const skillId of ["u05-core", "u05-use"]) {
      const entry = parsed.progress[`es/${skillId}`];
      if (!entry) throw new Error(`No progress recorded for ${skillId}.`);
      if (entry.attempts < 8) throw new Error(`${skillId} recorded only ${entry.attempts} attempts.`);
    }
  });

  await step("course path shows the current unit after low-accuracy practice", async () => {
    await page.goto(`${baseUrl}/course/es`, { waitUntil: "networkidle" });
    await page.getByText("You are here").first().waitFor({ timeout: 10_000 });
  });

  await step("review, progress and profile render with local progress", async () => {
    await page.goto(`${baseUrl}/review`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /the review queue/i }).waitFor();
    await page.goto(`${baseUrl}/progress`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /the honest numbers/i }).waitFor();
    await page.getByText(/words learned/i).first().waitFor();
    await page.goto(`${baseUrl}/profile`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /profile and course/i }).waitFor();
    const stored = await page.evaluate(() => window.localStorage.getItem("linguaforge.learner.v1.local-guest"));
    if (!stored) throw new Error("Learner state was not persisted to localStorage.");
    const parsed = JSON.parse(stored);
    if (parsed.settings.name !== "Smoke") throw new Error("Onboarding name did not persist.");
    if (parsed.lessonsCompleted < 2) throw new Error("Lesson completion did not persist.");
    if (!parsed.timeSpentSeconds || parsed.timeSpentSeconds < 1) throw new Error("Time spent was not recorded.");
  });

  await step("credits page lists attribution", async () => {
    await page.goto(`${baseUrl}/credits`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /credits and licences/i }).waitFor();
    await page.getByText(/needs-native-review/i).first().waitFor();
  });
} catch {
  // result already records the failure
}

await browser.close();
console.log(JSON.stringify(result, null, 2));
process.exit(result.steps.every((item) => item.ok) && errors.length === 0 ? 0 : 1);
