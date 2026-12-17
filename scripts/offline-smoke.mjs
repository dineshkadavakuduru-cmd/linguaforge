import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const base = process.argv[2] || "http://localhost:3002";
const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true,
});
try {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  // A missing speech API must show a visible fallback rather than throw.
  await context.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true });
  });
  const page = await context.newPage();
  await page.goto(base);
  await page.getByRole("button", { name: /continue as guest/i }).first().click();
  await page.waitForURL("**/onboarding");
  await page.goto(`${base}/learn/es/u01-core`);
  await page.getByRole("progressbar", { name: /lesson progress/i }).waitFor();
  await page.waitForFunction(async () => {
    const response = await caches.match(`${location.origin}/learn/es/u01-core`);
    return !!navigator.serviceWorker.controller && !!response;
  });
  await context.setOffline(true);
  await page.reload({ waitUntil: "load" });
  await page.getByRole("progressbar", { name: /lesson progress/i }).waitFor();
  assert(page.url().endsWith("/learn/es/u01-core"));
  await page.locator('[aria-label="Answer choices"] button').first().click();
  await page.getByRole("button", { name: /^continue/i }).last().click();
  await page.locator("main form input").fill("hello");
  await page.getByRole("button", { name: /^check/i }).click();
  await page.getByRole("button", { name: /^continue/i }).last().click();
  await page.locator('[aria-label="Answer choices"] button').first().click();
  await page.getByRole("button", { name: /^continue/i }).last().click();
  await page.getByText("Audio unavailable", { exact: true }).first().waitFor();
  console.log("PASS: warmed lesson reloads offline, accepts an answer, and shows Audio unavailable without speechSynthesis.");
} finally {
  await browser.close();
}
