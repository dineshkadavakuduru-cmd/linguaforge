// Capture every route at three widths for design review.
// Usage: node scripts/capture-screenshots.mjs before|after [baseUrl]
// Uses the locally installed Chrome so no browser download is needed.
import { chromium } from "playwright-core";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const phase = process.argv[2] || "after";
const baseUrl = process.argv[3] || "http://localhost:3002";
const chromeCandidates = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
];
const executablePath = chromeCandidates.find((candidate) => existsSync(candidate));
if (!executablePath) throw new Error("Chrome or Edge is required for screenshots.");

const routes = [
  { name: "landing", path: "/" },
  { name: "auth", path: "/auth" },
  { name: "credits", path: "/credits" },
  { name: "onboarding", path: "/onboarding", learner: "new" },
  { name: "dashboard", path: "/dashboard", learner: "active" },
  { name: "course", path: "/course/es", learner: "active" },
  { name: "learn", path: "/learn/es/u01-core", learner: "active" },
  { name: "review", path: "/review", learner: "active" },
  { name: "progress", path: "/progress", learner: "active" },
  { name: "profile", path: "/profile", learner: "active" },
  { name: "upgrade", path: "/upgrade", learner: "active" },
];

const widths = [
  { name: "390", width: 390, height: 844 },
  { name: "768", width: 768, height: 1024 },
  { name: "1440", width: 1440, height: 900 },
];

const outDir = path.join(process.cwd(), "docs", phase);
mkdirSync(outDir, { recursive: true });

function seedState(kind) {
  const now = new Date();
  const day = (offset) => {
    const date = new Date(now.getTime() + offset * 86_400_000);
    return date.toISOString().slice(0, 10);
  };
  const iso = (offsetDays) => new Date(now.getTime() + offsetDays * 86_400_000).toISOString();
  const baseCard = (dueOffset) => ({
    due: iso(dueOffset),
    stability: 6.2,
    difficulty: 4.8,
    elapsed_days: 3,
    scheduled_days: 5,
    reps: 3,
    lapses: 0,
    state: 2,
    last_review: iso(-3),
  });
  const progress = {
    "es/u01-core": {
      lang: "es",
      skillId: "u01-core",
      card: baseCard(-1),
      mastery: 0.42,
      attempts: 18,
      correct: 15,
      lastReviewedAt: iso(-3),
      firstSeenAt: iso(-9),
    },
    "es/u02-core": {
      lang: "es",
      skillId: "u02-core",
      card: baseCard(2),
      mastery: 0.28,
      attempts: 10,
      correct: 7,
      lastReviewedAt: iso(-2),
      firstSeenAt: iso(-8),
    },
    "ja/u01-core": {
      lang: "ja",
      skillId: "u01-core",
      card: baseCard(1),
      mastery: 0.35,
      attempts: 12,
      correct: 10,
      lastReviewedAt: iso(-1),
      firstSeenAt: iso(-6),
    },
  };
  return {
    version: 1,
    settings: {
      name: "Ana",
      activeLanguages: ["es", "ja"],
      level: "some",
      placementUnit: 5,
      dailyGoalXp: 40,
      onboardingComplete: kind === "active",
    },
    xp: kind === "active" ? 236 : 0,
    freezes: 1,
    activeDays: kind === "active" ? [day(-4), day(-2), day(-1), day(0)] : [],
    progress: kind === "active" ? progress : {},
    lessonsCompleted: kind === "active" ? 7 : 0,
    timeSpentSeconds: kind === "active" ? 1460 : 0,
    firstLessonAt: kind === "active" ? iso(-9) : null,
    daily: {
      date: day(0),
      xp: kind === "active" ? 30 : 0,
      answered: kind === "active" ? 9 : 0,
      correct: kind === "active" ? 8 : 0,
    },
    createdAt: iso(-9),
    savedAt: new Date().toISOString(),
  };
}

const browser = await chromium.launch({ executablePath, headless: true });
const report = [];

for (const viewport of widths) {
  for (const route of routes) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      reducedMotion: "reduce",
    });
    if (route.learner) {
      const seeded = seedState(route.learner);
      await context.addInitScript(
        ({ learner }) => {
          try {
            window.localStorage.setItem("linguaforge.session.demo", "1");
            window.localStorage.setItem("linguaforge.learner.v1.local-guest", JSON.stringify(learner));
          } catch {
            /* ignore */
          }
        },
        { learner: seeded },
      );
    }
    const page = await context.newPage();
    const consoleErrors = [];
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => consoleErrors.push(error.message));
    let status = "ok";
    try {
      const response = await page.goto(`${baseUrl}${route.path}`, { waitUntil: "networkidle", timeout: 45_000 });
      status = String(response?.status() ?? "unknown");
      // Let fonts settle and the one-time logo intro finish.
      await page.waitForTimeout(1900);
      if (route.name === "landing" && phase !== "before") {
        const outside = await page.locator("header a, header button").evaluateAll((elements) =>
          elements.filter((element) => {
            const rect = element.getBoundingClientRect();
            return rect.width > 0 && (rect.left < 0 || rect.right > window.innerWidth);
          }).map((element) => element.textContent?.trim()),
        );
        if (outside.length) throw new Error(`Header controls outside viewport: ${outside.join(", ")}`);
      }
      await page.screenshot({
        path: path.join(outDir, `${route.name}-${viewport.name}.png`),
        fullPage: true,
      });
    } catch (error) {
      status = "error";
      consoleErrors.push(error instanceof Error ? error.message : String(error));
    }
    report.push({ route: route.name, width: viewport.name, status, url: page.url(), consoleErrors });
    await context.close();
  }
}

// Dark-theme spot checks (after only) for the two densest screens. The theme
// default is light, so the stored preference is set explicitly.
if (phase === "after") {
  for (const viewport of widths) {
    for (const route of routes.filter((candidate) => ["landing", "dashboard"].includes(candidate.name))) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        colorScheme: "dark",
        reducedMotion: "reduce",
      });
      const seeded = route.learner ? seedState(route.learner) : null;
      await context.addInitScript(
        ({ learner }) => {
          try {
            window.localStorage.setItem("theme", "dark");
            if (learner) {
              window.localStorage.setItem("linguaforge.session.demo", "1");
              window.localStorage.setItem("linguaforge.learner.v1.local-guest", JSON.stringify(learner));
            }
          } catch {
            /* ignore */
          }
        },
        { learner: seeded },
      );
      const page = await context.newPage();
      const consoleErrors = [];
      page.on("console", (message) => {
        if (message.type() === "error") consoleErrors.push(message.text());
      });
      page.on("pageerror", (error) => consoleErrors.push(error.message));
      let status = "ok";
      try {
        const response = await page.goto(`${baseUrl}${route.path}`, { waitUntil: "networkidle", timeout: 45_000 });
        status = String(response?.status() ?? "unknown");
        await page.waitForTimeout(1900);
        await page.screenshot({
          path: path.join(outDir, `dark-${route.name}-${viewport.name}.png`),
          fullPage: true,
        });
      } catch (error) {
        status = "error";
        consoleErrors.push(error instanceof Error ? error.message : String(error));
      }
      report.push({ route: `dark-${route.name}`, width: viewport.name, status, url: page.url(), consoleErrors });
      await context.close();
    }
  }
}

await browser.close();
console.log(JSON.stringify(report, null, 2));
writeFileSync(path.join(outDir, "capture-report.json"), JSON.stringify(report, null, 2));
if (phase !== "before" && report.some((entry) => entry.status !== "200" || entry.consoleErrors.length > 0)) {
  process.exitCode = 1;
}
