// Production-only mobile Lighthouse. Requires locally installed Chrome.
// Usage: node scripts/lighthouse-r2.cjs [baseUrl]
const puppeteer = require("puppeteer-core");
const { startFlow } = require("lighthouse");
const fs = require("node:fs");
const path = require("node:path");

(async () => {
  const base = process.argv[2] || "http://localhost:3002";
  const output = path.join(process.cwd(), "docs", "after-r2");
  fs.mkdirSync(output, { recursive: true });
  for (const [name, route] of [["home", "/"], ["auth", "/auth"], ["lesson", "/learn/es/u01-core"]]) {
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
      const flow = await startFlow(page, { name: `Round 2 ${name}` });
      await flow.navigate(`${base}${route}`);
      const result = await flow.createFlowResult();
      const lhr = result.steps[0].lhr;
      if (name === "lesson" && !lhr.finalDisplayedUrl.includes("/learn/es/u01-core")) {
        throw new Error(`Lesson audit redirected: ${lhr.finalDisplayedUrl}`);
      }
      const suffix = process.argv[3] ? `-${process.argv[3]}` : "";
      fs.writeFileSync(path.join(output, `lighthouse-${name}${suffix}.json`), JSON.stringify(lhr, null, 2));
      console.log(name, JSON.stringify(Object.fromEntries(Object.entries(lhr.categories).map(([key, value]) => [key, Math.round(value.score * 100)]))));
    } finally {
      await browser.close();
    }
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
