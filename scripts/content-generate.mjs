#!/usr/bin/env node
/**
 * Build the static curriculum JSON from the compact source files.
 *
 *   node scripts/content-generate.mjs es
 *   node scripts/content-generate.mjs            # all languages
 *
 * The source is authored by hand; IDs, romanization, examples, ranks, tags and
 * the review queue are derived deterministically. Nothing is fetched.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CONTENT_SCHEMA_VERSION,
  MIN_ITEMS_PER_LANGUAGE,
  exampleContains,
  validateCourse,
} from "./lib/content-schema.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceDir = path.join(root, "content", "source");
const outDir = path.join(root, "content", "curriculum");
const allLanguages = ["es", "ja", "fr", "de"];

const meta = {
  es: { name: "Spanish" },
  ja: { name: "Japanese" },
  fr: { name: "French" },
  de: { name: "German" },
};

/* ------------------------------------------------------------------ */
/* Kana → romaji                                                       */
/* ------------------------------------------------------------------ */

const kana = {
  あ: "a", い: "i", う: "u", え: "e", お: "o",
  か: "ka", き: "ki", く: "ku", け: "ke", こ: "ko",
  さ: "sa", し: "shi", す: "su", せ: "se", そ: "so",
  た: "ta", ち: "chi", つ: "tsu", て: "te", と: "to",
  な: "na", に: "ni", ぬ: "nu", ね: "ne", の: "no",
  は: "ha", ひ: "hi", ふ: "fu", へ: "he", ほ: "ho",
  ま: "ma", み: "mi", む: "mu", め: "me", も: "mo",
  や: "ya", ゆ: "yu", よ: "yo",
  ら: "ra", り: "ri", る: "ru", れ: "re", ろ: "ro",
  わ: "wa", ゐ: "i", ゑ: "e", を: "o", ん: "n",
  が: "ga", ぎ: "gi", ぐ: "gu", げ: "ge", ご: "go",
  ざ: "za", じ: "ji", ず: "zu", ぜ: "ze", ぞ: "zo",
  だ: "da", ぢ: "ji", づ: "zu", で: "de", ど: "do",
  ば: "ba", び: "bi", ぶ: "bu", べ: "be", ぼ: "bo",
  ぱ: "pa", ぴ: "pi", ぷ: "pu", ぺ: "pe", ぽ: "po",
  ぁ: "a", ぃ: "i", ぅ: "u", ぇ: "e", ぉ: "o",
  ゃ: "ya", ゅ: "yu", ょ: "yo", ゔ: "vu", ゎ: "wa",
};

const digraphs = {
  きゃ: "kya", きゅ: "kyu", きょ: "kyo",
  しゃ: "sha", しゅ: "shu", しょ: "sho",
  ちゃ: "cha", ちゅ: "chu", ちょ: "cho",
  にゃ: "nya", にゅ: "nyu", にょ: "nyo",
  ひゃ: "hya", ひゅ: "hyu", ひょ: "hyo",
  みゃ: "mya", みゅ: "myu", みょ: "myo",
  りゃ: "rya", りゅ: "ryu", りょ: "ryo",
  ぎゃ: "gya", ぎゅ: "gyu", ぎょ: "gyo",
  じゃ: "ja", じゅ: "ju", じょ: "jo",
  びゃ: "bya", びゅ: "byu", びょ: "byo",
  ぴゃ: "pya", ぴゅ: "pyu", ぴょ: "pyo",
  ふぁ: "fa", ふぃ: "fi", ふぇ: "fe", ふぉ: "fo",
  てぃ: "ti", でぃ: "di", うぃ: "wi", うぇ: "we", うぉ: "wo",
};

const particleExceptions = new Map([
  ["こんにちは", "konnichiwa"],
  ["こんばんは", "konbanwa"],
]);

function toHiragana(text) {
  return [...text]
    .map((char) => {
      const code = char.codePointAt(0);
      if (code >= 0x30a1 && code <= 0x30f6) return String.fromCodePoint(code - 0x60);
      return char;
    })
    .join("");
}

function romanizeCore(text) {
  let out = "";
  let doubleNext = false;
  for (let index = 0; index < text.length; ) {
    const char = text[index];
    if (char === "っ") {
      doubleNext = true;
      index += 1;
      continue;
    }
    if (char === "ー") {
      const vowel = out.match(/[aeiou](?!.*[aeiou])/);
      out += vowel ? vowel[0] : "";
      index += 1;
      continue;
    }
    const pair = text.slice(index, index + 2);
    let syllable = digraphs[pair];
    if (syllable) {
      index += 2;
    } else {
      syllable = kana[char];
      index += 1;
    }
    if (syllable === undefined) {
      out += char;
      doubleNext = false;
      continue;
    }
    if (doubleNext) {
      syllable = syllable.startsWith("ch") ? `t${syllable}` : `${syllable[0]}${syllable}`;
      doubleNext = false;
    }
    out += syllable;
  }
  return out;
}

export function romanize(text) {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((rawToken) => {
      const token = rawToken.replace(/[。、，．！？!?.,]/g, "");
      if (!token) return "";
      if (particleExceptions.has(token)) return particleExceptions.get(token);
      let stem = toHiragana(token);
      let suffix = "";
      if (stem.length > 1 && stem.endsWith("は")) {
        stem = stem.slice(0, -1);
        suffix = " wa";
      } else if (stem.length > 1 && stem.endsWith("へ")) {
        stem = stem.slice(0, -1);
        suffix = " e";
      } else if (stem.length > 1 && stem.endsWith("を")) {
        stem = stem.slice(0, -1);
        suffix = " o";
      }
      return `${romanizeCore(stem)}${suffix}`.trim();
    })
    .filter(Boolean)
    .join(" ");
}

/* ------------------------------------------------------------------ */
/* Source parsing                                                      */
/* ------------------------------------------------------------------ */

function parseSource(language, text) {
  const units = [];
  let unit = null;
  let skill = null;
  let lineNumber = 0;

  for (const rawLine of text.split(/\r?\n/)) {
    lineNumber += 1;
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const parts = line.split("|").map((part) => part.trim());
    const tag = parts[0];
    const where = `${language}.txt:${lineNumber}`;

    if (tag === "U") {
      if (!unit && units.length) throw new Error(`${where}: previous unit has no items.`);
      const [, id, cefr, title, summary] = parts;
      if (!/^u\d{2}$/.test(id)) throw new Error(`${where}: bad unit id "${id}".`);
      unit = { id, cefr, title, summary, items: [], skills: [] };
      units.push(unit);
      skill = null;
      continue;
    }
    if (tag === "S") {
      if (!unit) throw new Error(`${where}: skill outside a unit.`);
      const [, title, summary] = parts;
      if (!title) throw new Error(`${where}: skill needs a title.`);
      skill = { id: "", title, summary: summary ?? "", items: [] };
      unit.skills.push(skill);
      continue;
    }
    if (!unit || !skill) throw new Error(`${where}: item outside a unit and skill.`);
    if (!["w", "p", "l", "g"].includes(tag)) throw new Error(`${where}: unknown row type "${tag}".`);
    const [, target, en, note] = parts;
    if (!target || !en) throw new Error(`${where}: item needs target|english.`);
    const kind = { w: "word", p: "phrase", l: "line", g: "grammar" }[tag];
    if (kind === "grammar" && !note) throw new Error(`${where}: grammar row needs a note as the fourth field.`);
    skill.items.push({ kind, target, en, note: note ?? "" });
  }

  if (!units.length) throw new Error(`${language}.txt: no units.`);
  return units;
}

function loadFrequency(language) {
  const file = path.join(root, "content", "frequency", `${language}.json`);
  if (!fs.existsSync(file)) return { items: {} };
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function buildCourse(language, units) {
  const used = new Set();
  const frequency = loadFrequency(language);
  let rank = 0;
  let grammarCount = 0;

  const built = units.map((unit, unitIndex) => {
    if (unit.skills.length !== 2) {
      throw new Error(`${language} ${unit.id}: expected exactly two skills, found ${unit.skills.length}.`);
    }
    const items = [];
    const skills = unit.skills.map((skill, skillIndex) => {
      const itemIds = [];
      skill.items.forEach((sourceItem, itemIndex) => {
        rank += 1;
        const id = `${language}-${unit.id}-${String(items.length + 1).padStart(2, "0")}`;
        if (used.has(id)) throw new Error(`${language} ${unit.id}: duplicate id ${id}.`);
        used.add(id);

        let example = sourceItem.target;
        let exampleEn = sourceItem.en;
        if (sourceItem.kind === "word") {
          const partner = unit.skills
            .flatMap((candidateSkill) => candidateSkill.items)
            .filter((candidate) => candidate.kind !== "word" && candidate.target !== sourceItem.target)
            .find((candidate) => exampleContains(candidate.target, sourceItem.target, language));
          if (!partner) {
            throw new Error(`${language} ${unit.id}: word "${sourceItem.target}" has no phrase in its unit that uses it.`);
          }
          example = partner.target;
          exampleEn = partner.en;
        }
        const defaultNote =
          sourceItem.kind === "word"
            ? "The example shows this word in a real sentence."
            : sourceItem.kind === "grammar"
              ? ""
              : "Learn this as one block; say it aloud before checking the translation.";
        const note = sourceItem.note || defaultNote;
        if (sourceItem.kind === "grammar") grammarCount += 1;

        items.push({
          id,
          kind: sourceItem.kind,
          target: sourceItem.target,
          en: sourceItem.en,
          ...(language === "ja" ? { romanization: romanize(sourceItem.target) } : {}),
          example,
          exampleEn,
          audioText: sourceItem.target.replace(/^[—–-]\s*/, ""),
          note,
          difficulty: unit.cefr,
          courseOrder: rank,
          corpusRank: frequency.items?.[id] ?? null,
          tags: [unit.id, `${unit.cefr.toLowerCase()}-${sourceItem.kind}`, sourceItem.kind],
          reviewStatus: "needs-native-review",
          source: "linguaforge-authored-seed",
        });
        itemIds.push(id);
      });
      if (itemIds.length === 0) throw new Error(`${language} ${unit.id}: skill ${skillIndex} has no items.`);
      if (skillIndex === 0 && itemIds.length < 9) {
        throw new Error(`${language} ${unit.id}: core skill should have 9 items (8 words + grammar).`);
      }
      return {
        id: `${unit.id}-${skillIndex === 0 ? "core" : "use"}`,
        title: skill.title,
        summary: skill.summary,
        itemIds,
      };
    });

    return {
      id: unit.id,
      index: unitIndex + 1,
      cefr: unit.cefr,
      title: unit.title,
      summary: unit.summary,
      items,
      skills,
    };
  });

  if (grammarCount !== built.length) {
    throw new Error(`${language}: expected one grammar note per unit, found ${grammarCount}.`);
  }

  return {
    schemaVersion: CONTENT_SCHEMA_VERSION,
    language,
    generatedBy: "scripts/content-generate.mjs",
    units: built,
  };
}

/* ------------------------------------------------------------------ */
/* Review queue                                                        */
/* ------------------------------------------------------------------ */

function writeReviewQueue() {
  const rows = [];
  for (const language of allLanguages) {
    const file = path.join(outDir, `${language}.json`);
    if (!fs.existsSync(file)) continue;
    const course = JSON.parse(fs.readFileSync(file, "utf8"));
    const items = course.units.flatMap((unit) => unit.items);
    const flagged = items.filter((item) => item.reviewStatus === "needs-native-review");
    rows.push({ language, units: course.units.length, items: items.length, flagged: flagged.length });
  }
  const total = rows.reduce((sum, row) => sum + row.flagged, 0);
  const lines = [
    "# Native review queue",
    "",
    `Generated ${new Date().toISOString().slice(0, 10)} by \`npm run content:generate\`.`,
    "",
    "Every item in the static curriculum is marked `needs-native-review` in JSON. The",
    "course was composed from authored seeds by a deterministic script (examples,",
    "romanization, ordering, tags); no native speaker has checked it yet. Treat it as a",
    "strong draft, not as a finished course.",
    "",
    "| Language | Units | Items | Flagged |",
    "| --- | ---: | ---: | ---: |",
    ...rows.map((row) => `| ${row.language} | ${row.units} | ${row.items} | ${row.flagged} |`),
    `| **Total** | | | **${total}** |`,
    "",
    "## How to review",
    "",
    "1. Run `npm run content:review -- es` (or `ja`, `fr`, `de`) to print every flagged",
    "   item with its translation, example and note as a checklist.",
    "2. Work unit by unit. Check grammar, register, counters, gender and anything that",
    "   sounds translated rather than said.",
    "3. Edit `content/source/<lang>.txt` (the source of truth), then run",
    "   `npm run content:generate -- <lang> && npm run content:check`.",
    "4. When a unit is signed off, change its items to `reviewStatus: \"reviewed\"` in the",
    "   generator by adding a per-unit override; until then the queue stays honest.",
    "",
    "## What is already checked automatically",
    "",
    "- unique ids and unique targets within a language",
    "- every item has a translation, example sentence, audio text, difficulty and tags",
    "- every Japanese item has romanization (generated from kana)",
    "- every word is used by a phrase in the same unit",
    "- 12–20 items per unit, at least 300 per language, CEFR order, a contiguous course order",
    "- a corpus rank from an openly licensed list (es/fr/de); Japanese cannot be ranked this way",
    "",
    "## Ranks and licences",
    "",
    "- `courseOrder` is the authored teaching sequence. It claims nothing about real-world",
    "  frequency; earlier units are simply taught first.",
    "- `corpusRank` comes from Hermit Dave's FrequencyWords lists (OpenSubtitles 2018,",
    "  CC BY-SA 4.0). It is the lowest rank among an item's tokens, so it is a rough",
    "  frequency signal, not a lemma-level count. Items the list does not contain keep",
    "  `null` rather than a guessed number. See `CREDITS.md`.",
    "- Japanese items are all `null`: the open lists tokenise kanji, while this course is",
    "  written in spaced kana. A rank would describe a different unit.",
    "",
    "## Automated back-translation",
    "",
    "`npm run content:crosscheck` can ask an LLM to back-translate sampled items and rank",
    "the disagreements with the stored English. It is a triage aid that reduces the",
    "native reviewer's reading load. It does not replace a native speaker, and it cannot",
    "certify register, politeness or regional usage.",
    "",
    "## Licensing",
    "",
    "No Tatoeba, Wiktionary or textbook text was copied. The seeds are original writing",
    "for this project. See `CREDITS.md`.",
    "",
  ];
  const target = path.join(root, "docs", "REVIEW-QUEUE.md");
  // Keep a previously generated crosscheck section; it is expensive to re-run and
  // should not be silently erased by a content regeneration.
  let preserved = "";
  if (fs.existsSync(target)) {
    const previous = fs.readFileSync(target, "utf8");
    const match = /<!-- crosscheck:start -->[\s\S]*?<!-- crosscheck:end -->/.exec(previous);
    if (match) preserved = `\n${match[0]}\n`;
  }
  fs.writeFileSync(target, `${lines.join("\n")}${preserved}`, "utf8");
}

/**
 * A small catalog so the marketing page and learner state can show language names,
 * counts, samples and skill titles without shipping all four compiled courses.
 * It is generated from the same JSON the app imports, so the counts are measured,
 * never hand-written.
 */
function writeCatalog() {
  const languages = {};
  let corpusSize = 0;
  for (const language of allLanguages) {
    const file = path.join(outDir, `${language}.json`);
    if (!fs.existsSync(file)) continue;
    const course = JSON.parse(fs.readFileSync(file, "utf8"));
    const byId = new Map(course.units.flatMap((unit) => unit.items.map((item) => [item.id, item])));
    const skills = [];
    for (const unit of course.units) {
      for (const skill of unit.skills) {
        skills.push({
          id: skill.id,
          title: `${unit.title}: ${skill.title}`,
          level: unit.cefr,
          unitId: unit.id,
        });
        for (const itemId of skill.itemIds) {
          if (byId.get(itemId)?.kind !== "grammar") corpusSize += 1;
        }
      }
    }
    const firstSkill = course.units[0]?.skills[0];
    const sampleItems = (firstSkill?.itemIds ?? [])
      .map((itemId) => byId.get(itemId))
      .filter((item) => item && item.kind !== "grammar");
    const sample = sampleItems[3] ?? sampleItems[0];
    languages[language] = {
      sample: sample ? { target: sample.target, ...(sample.romanization ? { romanization: sample.romanization } : {}) } : null,
      skills,
    };
  }
  const catalog = { generatedBy: "npm run content:generate", corpusSize, languages };
  fs.writeFileSync(path.join(root, "content", "catalog.json"), `${JSON.stringify(catalog, null, 2)}\n`, "utf8");
  console.log(`✓ content/catalog.json (corpus ${corpusSize})`);
}

/* ------------------------------------------------------------------ */

function main() {
  const requested = process.argv.slice(2).filter((value) => !value.startsWith("-"));
  const languages = requested.length ? requested : allLanguages;
  fs.mkdirSync(outDir, { recursive: true });

  for (const language of languages) {
    if (!allLanguages.includes(language)) throw new Error(`Unknown language "${language}". Use one of: ${allLanguages.join(", ")}.`);
    const sourcePath = path.join(sourceDir, `${language}.txt`);
    if (!fs.existsSync(sourcePath)) throw new Error(`Missing source: ${sourcePath}`);
    const units = parseSource(language, fs.readFileSync(sourcePath, "utf8"));
    const course = buildCourse(language, units);
    const errors = validateCourse(course);
    if (errors.length) {
      console.error(`✗ ${language}: ${errors.length} problem(s)`);
      for (const error of errors.slice(0, 40)) console.error(`  - ${error}`);
      process.exitCode = 1;
      continue;
    }
    fs.writeFileSync(path.join(outDir, `${language}.json`), `${JSON.stringify(course, null, 2)}\n`, "utf8");
    const items = course.units.reduce((sum, unit) => sum + unit.items.length, 0);
    console.log(`✓ ${language}: ${course.units.length} units, ${items} items (floor ${MIN_ITEMS_PER_LANGUAGE})`);
  }

  writeReviewQueue();
  console.log("✓ docs/REVIEW-QUEUE.md");
  writeCatalog();
}

main();
