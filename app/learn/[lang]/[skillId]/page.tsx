import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonPlayer } from "@/components/lesson/LessonPlayer";
import { getPack, getSkill } from "@/lib/content/packs";

interface LessonPageProps {
  params: { lang: string; skillId: string };
}

export function generateMetadata({ params }: LessonPageProps): Metadata {
  const pack = getPack(params.lang);
  const skill = getSkill(params.lang, params.skillId);
  if (!pack || !skill) return { title: "Lesson not found" };
  return {
    title: `${skill.title} · ${pack.name}`,
    description: skill.summary,
    robots: { index: false, follow: false },
  };
}

export default function LessonPage({ params }: LessonPageProps) {
  const pack = getPack(params.lang);
  const skill = getSkill(params.lang, params.skillId);
  if (!pack || !skill) notFound();

  return (
    <LessonPlayer
      lang={pack.id}
      skillId={skill.id}
      skillTitle={skill.title}
      languageName={pack.name}
      speechLocale={pack.speechLocale}
      summary={skill.summary}
    />
  );
}
