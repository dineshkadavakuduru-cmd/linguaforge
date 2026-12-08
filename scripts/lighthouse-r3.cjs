// Production-only mobile Lighthouse for Round 3. Requires locally installed Chrome.
// Usage: node scripts/lighthouse-r3.cjs [baseUrl] [runLabel]
// Writes docs/after-r3/lighthouse-<route>-<runLabel>.json plus a bottleneck summary.
const puppeteer = require("puppeteer-core");
const { startFlow } = require("lighthouse");
const fs = require("node:fs");
const path = require("node:path");

const ROUTES = [
  ["home", "/"],
  ["auth", "/auth"],
  ["lesson", "/learn/es/u01-core"],
];

function summarize(lhr) {
  const audit = (id) => lhr.audits[id];
  const requests = (audit("network-requests")?.details?.items ?? [])
    .filter((item) => item.transferSize > 0)
    .sort((a, b) => b.transferSize - a.transferSize)
    .slice(0, 12)
    .map((item) => ({
      url: item.url.replace(/^https?:\/\/[^/]+/, ""),
      transferKB: Math.round(item.transferSize / 1024),
      resourceType: item.resourceType,
      statusCode: item.statusCode,
    }));
  const lcpElement = audit("largest-contentful-paint-element")?.details?.items?.[0]?.items?.[0]?.node?.snippet ?? null;
  return {
    performance: Math.round(lhr.categories.performance.score * 100),
    metrics: {
      fcp: audit("first-contentful-paint")?.displayValue,
      lcp: audit("largest-contentful-paint")?.displayValue,
      tbt: audit("total-blocking-time")?.displayValue,
      cls: audit("cumulative-layout-shift")?.displayValue,
      speedIndex: audit("speed-index")?.displayValue,
    },
    lcpElement,
    bootup: audit("bootup-time")?.displayValue,
    mainThread: audit("mainthread-work-breakdown")?.displayValue,
    unusedJsKB: Math.round((audit("unused-javascript")?.details?.overallSavingsBytes ?? 0) / 1024),
    renderBlockingMs: audit("render-blocking-resources")?.displayValue,
    totalByteWeightKB: Math.round((audit("total-byte-weight")?.numericValue ?? 0) / 1024),
    topRequests: requests,
  };
}

(async () => {
  const base = process.argv[2] || "http://localhost:3002";
  const runLabel = process.argv[3] || "run";
  const output = path.join(process.cwd(), "docs", "after-r3");
  fs.mkdirSync(output, { recursive: true });
  const summaries = {};
  for (const [name, route] of ROUTES) {
    const browser = await puppeteer.launch({
      executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
      headless: true,
      args: ["--no-sandbox"],
    });
    try {
      const page = await browser.newPage();
      if (name === "lesson") {
        await page.goto(base);
        // Dummy local guest, no cloud credentials or tokens.
        await page.evaluate(() => {
          localStorage.setItem("linguaforge.session.demo", "1");
          localStorage.setItem("linguaforge.learner.v1.local-guest", JSON.stringify({
            version: 1, settings: { activeLanguages: ["es"], onboardingComplete: true },
          }));
        });
      }
      const flow = await startFlow(page, { name: `Round 3 ${name} ${runLabel}` });
      await flow.navigate(`${base}${route}`);
      const result = await flow.createFlowResult();
      const lhr = result.steps[0].lhr;
      if (name === "lesson" && !lhr.finalDisplayedUrl.includes("/learn/es/u01-core")) {
        throw new Error(`Lesson audit redirected: ${lhr.finalDisplayedUrl}`);
      }
      fs.writeFileSync(path.join(output, `lighthouse-${name}-${runLabel}.json`), JSON.stringify(lhr, null, 2));
      summaries[name] = summarize(lhr);
      console.log(name, JSON.stringify(Object.fromEntries(Object.entries(lhr.categories).map(([key, value]) => [key, Math.round(value.score * 100)]))));
    } finally {
      await browser.close();
    }
  }
  fs.writeFileSync(path.join(output, `summary-${runLabel}.json`), JSON.stringify(summaries, null, 2));
})().catch((error) => { console.error(error); process.exitCode = 1; });
