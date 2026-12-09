import type { Exercise } from "@/lib/content/exercises";

/** Public issue tracker for content corrections. No backend, no account, no PII. */
export const CONTENT_REPORT_REPO = "https://github.com/dineshkadavakuduru-cmd/linguaforge";
const MAX_FIELD = 300;

function clip(value: string) {
  const trimmed = value.trim();
  return trimmed.length > MAX_FIELD ? `${trimmed.slice(0, MAX_FIELD - 1)}…` : trimmed;
}

interface ReportMistakeProps {
  lang: string;
  languageName: string;
  skillId: string;
  exercise: Exercise;
  /** Visible link text. Defaults to "Report a mistake". */
  label?: string;
}

/**
 * A prefilled GitHub issue with everything a reviewer needs and nothing about the
 * learner: language, unit, item id, and the exact text that was shown. Opening an
 * issue is a normal page visit to github.com, so there is no new API, storage or
 * analytics surface.
 */
export function reportMistakeUrl({ lang, languageName, skillId, exercise }: Omit<ReportMistakeProps, "label">) {
  const unit = skillId.split("-")[0] ?? skillId;
  const itemIds = exercise.itemIds?.length ? exercise.itemIds.join(", ") : "unknown";
  const body = [
    `**Language:** ${languageName} (${lang})`,
    `**Unit:** ${unit}`,
    `**Skill:** ${skillId}`,
    `**Item id:** ${itemIds}`,
    `**Exercise:** ${exercise.kind}`,
    `**Shown text:** ${clip(exercise.prompt)}`,
    `**Shown answer:** ${clip(exercise.answer)}`,
    "",
    "What is wrong? (translation, register, spelling, romanization, audio…)",
    "",
    "",
    "---",
    "Filed from the lesson screen. The fields above are curriculum text only; no account, device or progress data is attached.",
  ].join("\n");
  const params = new URLSearchParams({
    title: `Content issue: ${itemIds.split(",")[0].trim()}`,
    body,
    labels: "content-report",
  });
  return `${CONTENT_REPORT_REPO}/issues/new?${params.toString()}`;
}

export function ReportMistake({ lang, languageName, skillId, exercise, label = "Report a mistake" }: ReportMistakeProps) {
  return (
    <a
      href={reportMistakeUrl({ lang, languageName, skillId, exercise })}
      target="_blank"
      rel="noreferrer noopener"
      className="text-xs font-semibold text-muted underline decoration-line underline-offset-4 hover:text-ink"
    >
      {label}
      <span className="sr-only"> (opens the LinguaForge issue tracker in a new tab)</span>
    </a>
  );
}
