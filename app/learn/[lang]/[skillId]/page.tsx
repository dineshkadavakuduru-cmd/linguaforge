import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonPlayer } from "@/components/lesson/LessonPlayer";
import { getPack, getSkill } from "@/lib/content/packs";

interface LessonPageProps {
  params: { lang: string; skillId: string };
  searchParams?: { mix?: string | string[] };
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

export default function LessonPage({ params, searchParams }: LessonPageProps) {
  const pack = getPack(params.lang);
  const skill = getSkill(params.lang, params.skillId);
  if (!pack || !skill) notFound();
  const mix = searchParams?.mix === "1" || (Array.isArray(searchParams?.mix) && searchParams.mix.includes("1"));

  return (
    <LessonPlayer
      lang={pack.id}
      skillId={skill.id}
      skillTitle={skill.title}
      languageName={pack.name}
      speechLocale={pack.speechLocale}
      summary={skill.summary}
      mix={mix}
    />
  );
}
