#!/usr/bin/env node
/**
 * Optional reviewer aid: ask a model to back-translate sampled curriculum items and
 * rank where its English disagrees with the stored English.
 *
 * This never edits content, never calls the app, and never runs in CI. It exists so a
 * native reviewer reads the 10–20 suspicious items first instead of all 306 per
 * language. It is not a substitute for a native speaker: back-translation cannot
 * judge register, politeness level, regional usage or whether a phrase is something
 * people actually say.
 *
 *   npm run content:crosscheck                 # 24 items per language, all languages
 *   npm run content:crosscheck -- es --limit=40
 *
 * Without OPENROUTER_API_KEY it prints a skip notice and exits 0, so the default
 * `npm run check` path stays offline and free.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const queueFile = path.join(root, "docs", "REVIEW-QUEUE.md");
const LANGUAGES = ["es", "ja", "fr", "de"];
const LANGUAGE_NAMES = { es: "Spanish", ja: "Japanese", fr: "French", de: "German" };

const args = process.argv.slice(2);
const languages = args.filter((value) => LANGUAGES.includes(value));
const limitArg = args.find((value) => value.startsWith("--limit="));
const limit = limitArg ? Math.max(1, Number(limitArg.split("=")[1]) || 24) : 24;
const BATCH = 12;
const MODEL = process.env.OPENROUTER_MODEL || "google/gemini-flash-1.5";

if (!process.env.OPENROUTER_API_KEY) {
  console.log("content:crosscheck skipped: OPENROUTER_API_KEY is not set.");
  console.log("Set it and re-run if you want back-translation triage. The course is unchanged.");
  process.exit(0);
}

const targets = languages.length ? languages : LANGUAGES;

/** Stable deterministic order so two runs sample the same items. */
function hash(value) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function sample(language) {
  const course = JSON.parse(fs.readFileSync(path.join(root, "content", "curriculum", `${language}.json`), "utf8"));
  const items = course.units
    .flatMap((unit) => unit.items)
    .filter((item) => item.kind !== "grammar")
    .sort((a, b) => hash(a.id) - hash(b.id));
  return items.slice(0, limit).map((item) => ({
    id: item.id,
    target: item.target,
    en: item.en,
    kind: item.kind,
  }));
}

function extractJson(text) {
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function reviewBatch(language, batch) {
  const prompt = [
    `You are a meticulous ${LANGUAGE_NAMES[language]}–English reviewer.`,
    "For each item: translate the target into natural English WITHOUT looking at the stored English, then compare the two.",
    "Judge meaning, register and naturalness. A literal but grammatically wrong stored English is a disagreement; a different-but-equivalent wording is not.",
    `Return a JSON array only, one object per item, with keys: id (string), back (your back-translation), verdict ("agree" | "minor" | "disagree" | "unclear"), severity (1 = cosmetic, 2 = misleading, 3 = wrong meaning), note (one short sentence, empty when agree).`,
    "Items:",
    JSON.stringify(batch, null, 0),
  ].join("\n");

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(90_000),
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "https://linguaforge-opal.vercel.app",
      "X-Title": "LinguaForge content crosscheck",
    },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0,
      max_tokens: 1800,
      messages: [
        { role: "system", content: "You return only valid JSON. No markdown fences, no commentary." },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const payload = await response.json();
  const text = payload?.choices?.[0]?.message?.content;
  if (typeof text !== "string") throw new Error("empty model response");
  const parsed = extractJson(text);
  if (!Array.isArray(parsed)) throw new Error("model did not return a JSON array");
  const byId = new Map(batch.map((item) => [item.id, item]));
  return parsed
    .filter((entry) => entry && typeof entry.id === "string" && byId.has(entry.id))
    .map((entry) => ({
      language,
      ...byId.get(entry.id),
      back: String(entry.back ?? "").slice(0, 200),
      verdict: ["agree", "minor", "disagree", "unclear"].includes(entry.verdict) ? entry.verdict : "unclear",
      severity: Math.min(3, Math.max(1, Math.round(Number(entry.severity) || 2))),
      note: String(entry.note ?? "").slice(0, 240),
    }));
}

function cell(value) {
  return String(value ?? "")
    .replace(/\|/g, "\\|")
    .replace(/\s+/g, " ")
    .trim();
}

function writeSection(rows, summary) {
  const start = "<!-- crosscheck:start -->";
  const end = "<!-- crosscheck:end -->";
  const found = rows
    .filter((row) => row.verdict === "disagree" || row.verdict === "minor" || row.verdict === "unclear")
    .sort((a, b) => b.severity - a.severity || a.language.localeCompare(b.language));
  const lines = [
    start,
    `## Automated back-translation (${new Date().toISOString().slice(0, 10)})`,
    "",
    `Model \`${MODEL}\` · sampled ${summary.sampled} of ${summary.total} quizzable items ` +
      `(${Object.entries(summary.perLanguage)
        .map(([lang, count]) => `${lang} ${count}`)
        .join(", ")}). ` +
      `${found.length} ranked for review${summary.failed ? `; ${summary.failed} batch(es) failed and were skipped` : ""}.`,
    "",
    "A crosscheck reduces the reading load; it does not replace a native speaker. Back-translation",
    "cannot judge politeness level, register or regional usage, and a model can share the same",
    "blind spot as the original translation.",
    "",
    found.length
      ? "| Rank | Severity | Language | Item | Target | Stored English | Back-translation | Note |\n| ---: | :---: | --- | --- | --- | --- | --- | --- |\n" +
        found
          .map(
            (row, index) =>
              `| ${index + 1} | ${row.severity} | ${row.language} | \`${cell(row.id)}\` | ${cell(row.target)} | ${cell(
                row.en,
              )} | ${cell(row.back)} | ${cell(row.note)} |`,
          )
          .join("\n")
      : "No disagreements were found in this sample. That is weak evidence, not a clean bill of health.",
    "",
    end,
  ].join("\n");

  const previous = fs.existsSync(queueFile) ? fs.readFileSync(queueFile, "utf8") : "# Native review queue\n";
  const block = new RegExp(`${start}[\\s\\S]*?${end}`);
  const next = block.test(previous)
    ? previous.replace(block, lines)
    : `${previous.replace(/\s*$/, "")}\n\n${lines}\n`;
  fs.writeFileSync(queueFile, next, "utf8");
  console.log(`✓ docs/REVIEW-QUEUE.md: ${found.length} ranked disagreements from ${summary.sampled} sampled items`);
}

async function main() {
  let total = 0;
  let sampled = 0;
  const perLanguage = {};
  const rows = [];
  let failed = 0;
  let batches = 0;
  for (const language of targets) {
    const items = sample(language);
    perLanguage[language] = items.length;
    sampled += items.length;
    const course = JSON.parse(fs.readFileSync(path.join(root, "content", "curriculum", `${language}.json`), "utf8"));
    total += course.units.flatMap((unit) => unit.items).filter((item) => item.kind !== "grammar").length;
    for (let index = 0; index < items.length; index += BATCH) {
      const batch = items.slice(index, index + BATCH);
      batches += 1;
      try {
        rows.push(...(await reviewBatch(language, batch)));
      } catch (error) {
        failed += 1;
        console.error(`- ${language} batch ${index / BATCH + 1}: ${error.message}`);
      }
    }
  }
  if (sampled === 0) {
    console.error("No items sampled. Run npm run content:generate first.");
    process.exit(1);
  }
  if (failed === batches) {
    console.error("Every batch failed; REVIEW-QUEUE.md was left unchanged.");
    process.exit(1);
  }
  writeSection(rows, { sampled, total, perLanguage, failed });
}

main().catch((error) => {
  console.error(`content:crosscheck failed: ${error.message}`);
  process.exit(1);
});
