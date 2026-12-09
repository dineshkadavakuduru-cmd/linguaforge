import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BookOpen, Code2, Languages, ShieldCheck } from "lucide-react";
import { Wordmark } from "@/components/brand/Brand";

export const metadata: Metadata = {
  title: "Credits and licences",
  description: "Where LinguaForge content, fonts and open-source software come from.",
};

const software = [
  ["Next.js, React, React DOM", "MIT"],
  ["Tailwind CSS, PostCSS, Autoprefixer", "MIT"],
  ["lucide-react icons", "ISC"],
  ["ts-fsrs", "MIT"],
  ["Firebase JS SDK", "Apache-2.0"],
  ["Radix UI primitives", "MIT"],
  ["Motion (Framer Motion)", "MIT"],
  ["canvas-confetti", "ISC"],
  ["date-fns", "MIT"],
];

export default function CreditsPage() {
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
        <Wordmark />
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Home
        </Link>
      </header>

      <main id="main" tabIndex={-1} className="mx-auto max-w-3xl px-4 pb-20 pt-6 sm:px-6">
        <p className="eyebrow">Attribution</p>
        <h1 className="display mt-2 text-4xl sm:text-5xl">Credits and licences</h1>
        <p className="mt-4 max-w-[62ch] text-[15px] leading-7 text-muted">
          LinguaForge is an independent project, not affiliated with Duolingo or any other
          language-learning company. Here is exactly what the course is made of.
        </p>

        <section className="mt-10 rounded-lg bg-surface p-6 sm:p-8" aria-labelledby="content-title">
          <div className="flex items-center gap-2">
            <Languages className="h-5 w-5 text-accent" aria-hidden="true" />
            <h2 id="content-title" className="font-display text-2xl font-semibold">Curriculum</h2>
          </div>
          <p className="mt-3 text-[15px] leading-7 text-muted">
            Every Spanish, Japanese, French and German item is original seed writing for this
            project, compiled offline by a checked script. No Tatoeba sentences, Wiktionary
            definitions, textbook pages or other third-party corpus text were copied in.
          </p>
          <ul className="mt-4 grid list-disc gap-2 pl-5 text-sm leading-6 text-muted">
            <li>Original curriculum: <a href="https://creativecommons.org/licenses/by/4.0/" className="font-bold underline">CC BY 4.0</a>. Attribute “LinguaForge curriculum contributors”, link to these credits, and indicate changes.</li>
            <li>Source of truth: <code className="rounded-xs bg-elevated px-1.5 py-0.5">content/source/*.txt</code></li>
            <li>Compiled output: <code className="rounded-xs bg-elevated px-1.5 py-0.5">content/curriculum/*.json</code></li>
            <li>Validation: <code className="rounded-xs bg-elevated px-1.5 py-0.5">npm run content:check</code></li>
          </ul>
          <p className="mt-4 text-[15px] leading-7 text-muted">
            Word-frequency ranks come from{" "}
            <a href="https://github.com/hermitdave/FrequencyWords" className="font-bold underline">
              Hermit Dave&apos;s FrequencyWords
            </a>{" "}
            (OpenSubtitles 2018), whose content is licensed{" "}
            <a href="https://creativecommons.org/licenses/by-sa/4.0/" className="font-bold underline">
              CC BY-SA 4.0
            </a>
            . The derived ranks in <code className="rounded-xs bg-elevated px-1.5 py-0.5">content/frequency/</code>{" "}
            keep that licence. Japanese items carry no corpus rank: the published lists tokenise kanji, while
            this course is written in spaced kana, so a rank would describe a different unit.
          </p>
          <p className="mt-4 rounded-sm bg-elevated px-4 py-3 text-sm leading-6 text-muted">
            Every item is marked <strong className="text-ink">needs-native-review</strong>. A native
            speaker has not signed the course off yet. Corrections are welcome and tracked in
            <code className="mx-1 rounded-xs bg-surface px-1.5 py-0.5">docs/REVIEW-QUEUE.md</code>.
          </p>
        </section>

        <section className="mt-6 rounded-lg bg-surface p-6 sm:p-8" aria-labelledby="fonts-title">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-accent" aria-hidden="true" />
            <h2 id="fonts-title" className="font-display text-2xl font-semibold">Typefaces</h2>
          </div>
          <p className="mt-3 text-[15px] leading-7 text-muted">
            Fraunces and Manrope are used under the SIL Open Font License 1.1 and loaded through
            Next.js font optimisation.
          </p>
        </section>

        <section className="mt-6 rounded-lg bg-surface p-6 sm:p-8" aria-labelledby="software-title">
          <div className="flex items-center gap-2">
            <Code2 className="h-5 w-5 text-accent" aria-hidden="true" />
            <h2 id="software-title" className="font-display text-2xl font-semibold">Open-source software</h2>
          </div>
          <ul className="mt-4 grid list-none gap-0 p-0 text-sm">
            {software.map(([name, licence]) => (
              <li key={name} className="flex items-baseline justify-between gap-4 border-b border-line py-2.5 last:border-b-0">
                <span>{name}</span>
                <span className="shrink-0 font-semibold text-muted">{licence}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs leading-5 text-muted">
            Full licence texts ship with each package under <code>node_modules/&lt;package&gt;/LICENSE</code>.
          </p>
        </section>

        <section className="mt-6 rounded-lg bg-elevated p-6 sm:p-8" aria-labelledby="privacy-title">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-accent" aria-hidden="true" />
            <h2 id="privacy-title" className="font-display text-2xl font-semibold">Data and privacy</h2>
          </div>
          <p className="mt-3 text-[15px] leading-7 text-muted">
            Progress lives in this browser and, when cloud accounts are configured, in your own
            Firestore document. There are no advertising SDKs, third-party analytics scripts or
            tracking pixels.
          </p>
        </section>

        <p className="mt-8 text-sm leading-6 text-muted">
          Found a mistake?{" "}
          <a
            href="https://github.com/dineshkadavakuduru-cmd/linguaforge/issues/new?labels=content-report"
            className="font-bold underline"
            target="_blank"
            rel="noreferrer noopener"
          >
            Open an issue
          </a>{" "}
          with the item id from the review queue. The fix goes into the source file, then through the
          generator and checker so the whole course stays consistent.
        </p>
      </main>
    </div>
  );
}
