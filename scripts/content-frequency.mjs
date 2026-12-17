#!/usr/bin/env node
/**
 * Attach an independently measured corpus rank to every curriculum item, using an
 * openly licensed frequency list instead of the editorial introduction order.
 *
 * Source: Hermit Dave's FrequencyWords (https://github.com/hermitdave/FrequencyWords),
 * token counts from OpenSubtitles 2018. The repository's code is MIT; the lists are
 * CC BY-SA 4.0, which is why this derived mapping is committed under the same licence
 * and attributed in CREDITS.md. Run once per list update; the output is deterministic
 * and committed, so `content:generate` never touches the network.
 *
 *   npm run content:frequency            # all languages with a usable list
 *   npm run content:frequency -- es fr   # just these
 *
 * Japanese is intentionally not ranked: the published list tokenises kanji forms,
 * while this course is written in spaced kana so word banks and romanization work.
 * Matching the two would produce noise, so those items keep `corpusRank: null` and
 * the course order is the only ordering claim there.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "content", "frequency");
const LANGUAGES = ["es", "fr", "de"];
const UNRANKABLE = {
  ja: "The openly licensed lists tokenise kanji forms; this course is written in spaced kana, so a rank would not describe the same unit.",
};

const SOURCE = "Hermit Dave FrequencyWords, OpenSubtitles 2018";
const SOURCE_URL = "https://github.com/hermitdave/FrequencyWords";
const LICENCE = "CC BY-SA 4.0";

function normalize(value) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z\u00c0-\u024f ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function listUrl(language) {
  return `https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/${language}/${language}_50k.txt`;
}

async function readList(language) {
  const response = await fetch(listUrl(language));
  if (!response.ok) throw new Error(`${language}: list download failed with HTTP ${response.status}`);
  const text = await response.text();
  const ranks = new Map();
  let rank = 0;
  for (const line of text.split(/\n/)) {
    const word = line.split(" ")[0];
    if (!word) continue;
    rank += 1;
    if (!ranks.has(word)) ranks.set(word, rank);
  }
  if (ranks.size < 1000) throw new Error(`${language}: list looks truncated (${ranks.size} words)`);
  return ranks;
}

async function writeLanguage(language) {
  const course = JSON.parse(fs.readFileSync(path.join(root, "content", "curriculum", `${language}.json`), "utf8"));
  const items = course.units.flatMap((unit) => unit.items);
  const ranks = await readList(language);
  const mapping = {};
  let ranked = 0;
  for (const item of items) {
    if (item.kind === "grammar") continue;
    let best = null;
    for (const token of normalize(item.target).split(" ")) {
      if (token.length < 2) continue;
      const candidate = ranks.get(token);
      if (candidate && (best === null || candidate < best)) best = candidate;
    }
    if (best !== null) {
      mapping[item.id] = best;
      ranked += 1;
    }
  }
  const payload = {
    generatedBy: "npm run content:frequency",
    source: SOURCE,
    sourceUrl: SOURCE_URL,
    licence: LICENCE,
    retrieved: new Date().toISOString().slice(0, 10),
    method: "Lowest rank among the item's normalized tokens (tokens of two or more letters). Inflected forms that the list does not contain are left null.",
    coverage: { items: items.length, ranked },
    items: Object.fromEntries(Object.entries(mapping).sort(([a], [b]) => a.localeCompare(b))),
  };
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, `${language}.json`), `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  const percent = ((100 * ranked) / items.length).toFixed(1);
  console.log(`✓ content/frequency/${language}.json: ${ranked}/${items.length} items ranked (${percent}%)`);
}

function writeUnrankable() {
  fs.mkdirSync(outDir, { recursive: true });
  for (const [language, reason] of Object.entries(UNRANKABLE)) {
    const file = path.join(outDir, `${language}.json`);
    const payload = {
      generatedBy: "npm run content:frequency",
      unavailable: reason,
      licence: "n/a",
      items: {},
    };
    fs.writeFileSync(file, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
    console.log(`- content/frequency/${language}.json: no rank (${reason})`);
  }
}

const requested = process.argv.slice(2).filter((value) => !value.startsWith("-"));
const targets = requested.length ? requested : LANGUAGES;
for (const language of targets) {
  if (!LANGUAGES.includes(language)) {
    console.error(`Unknown language "${language}". Use ${LANGUAGES.join(", ")}.`);
    process.exit(1);
  }
}
try {
  for (const language of targets) await writeLanguage(language);
  if (!requested.length) writeUnrankable();
} catch (error) {
  console.error(`content:frequency failed: ${error.message}`);
  console.error("The committed content/frequency/*.json files are unchanged.");
  process.exit(1);
}
