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

  await step("onboarding selects Japanese and keeps Spanish", async () => {
    await page.getByRole("button", { name: /japanese/i }).click();
    await page.getByRole("button", { name: /^continue$/i }).click();
    await page.getByRole("heading", { name: /where should we begin/i }).waitFor();
    await page.getByRole("radio", { name: /i know a little/i }).click();
    await page.getByRole("button", { name: /^continue$/i }).click();
    await page.getByRole("heading", { name: /how much is realistic/i }).waitFor();
    await page.getByRole("radio", { name: /steady/i }).click();
    await page.getByLabel(/what should we call you/i).fill("Smoke");
    await page.getByRole("button", { name: /start learning/i }).click();
    await page.waitForURL("**/dashboard", { timeout: 15_000 });
    await page.getByRole("heading", { name: /ready, smoke|good work, smoke/i }).waitFor();
  });

  await step("dashboard offers the first lesson", async () => {
    await page.getByText(/your courses/i).waitFor();
    await page.getByRole("link", { name: /start (lesson|review)/i }).first().click();
    await page.waitForURL("**/learn/**", { timeout: 15_000 });
    await page.getByRole("progressbar", { name: /lesson progress/i }).waitFor();
  });

  await step("a full eight-question lesson completes", async () => {
    for (let index = 0; index < 8; index += 1) {
      const choice = page.locator('[aria-label="Answer choices"] button').first();
      const typed = page.locator('input[placeholder="Type in the target language"], input[placeholder="Type in romaji"]');
      const check = page.getByRole("button", { name: /^check/i });
      const playReveal = page.getByRole("button", { name: /i said it/i });
      const matchPairs = page.locator('[aria-label="Answer choices"]');
      if (await choice.count()) {
        await choice.click();
      } else if (await typed.count()) {
        await typed.first().fill("hola");
        await check.click();
      } else if (await page.getByText(/tap the words in order/i).count()) {
        // Word bank: a partial answer is still a submitted answer, which is all the
        // smoke test needs in order to advance through the lesson.
        await page.locator('[aria-label="Word bank"] button').first().click();
        await page.getByRole("button", { name: /^check$/i }).click();
      } else if (await playReveal.count()) {
        await playReveal.click();
        await page.getByRole("button", { name: /i got it/i }).click();
      } else if (await page.getByText(/pick a phrase on the left/i).count()) {
        // Match: click each left item then its identical English text gives a wrong pair.
        // Use the answer shown in the feedback after two attempts is not available, so
        // pair by clicking every left/right combination until the board completes.
        for (let attempt = 0; attempt < 8; attempt += 1) {
          const left = page.locator("div.grid.grid-cols-2 > div").first().locator("button:not([disabled])");
          const right = page.locator("div.grid.grid-cols-2 > div").nth(1).locator("button:not([disabled])");
          if ((await left.count()) === 0) break;
          await left.first().click();
          await right.first().click();
          await page.waitForTimeout(120);
        }
      } else {
        throw new Error(`Unknown exercise at step ${index + 1}: ${await page.locator("main").innerText()}`);
      }
      const cont = page.getByRole("button", { name: /^continue/i });
      await cont.last().waitFor({ timeout: 8000 });
      await cont.last().click();
      if (await page.getByText(/session complete|that was clean/i).count()) break;
    }
    await page.getByText(/session complete|that was clean/i).first().waitFor({ timeout: 10_000 });
  });

  await step("review and profile render with local progress", async () => {
    await page.getByRole("link", { name: /back to today/i }).click();
    await page.waitForURL("**/dashboard");
    await page.goto(`${baseUrl}/review`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /the review queue/i }).waitFor();
    await page.goto(`${baseUrl}/profile`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /profile and course/i }).waitFor();
    const stored = await page.evaluate(() => window.localStorage.getItem("linguaforge.learner.v1.local-guest"));
    if (!stored) throw new Error("Learner state was not persisted to localStorage.");
    const parsed = JSON.parse(stored);
    if (parsed.settings.name !== "Smoke") throw new Error("Onboarding name did not persist.");
    if (parsed.lessonsCompleted < 1) throw new Error("Lesson completion did not persist.");
  });
} catch {
  // result already records the failure
}

await browser.close();
console.log(JSON.stringify(result, null, 2));
process.exit(result.steps.every((item) => item.ok) && errors.length === 0 ? 0 : 1);
