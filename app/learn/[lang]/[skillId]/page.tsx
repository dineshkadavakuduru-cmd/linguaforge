import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonPlayer } from "@/components/lesson/LessonPlayer";
import { buildMixedSession, buildSession } from "@/lib/content/exercises";
import { getPack, getSkill } from "@/lib/content/packs";
import { seedFor } from "@/lib/content/seed";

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
  const seed = seedFor(`${pack.id}:${skill.id}`);
  const initialExercises = mix
    ? buildMixedSession({ lang: pack.id, skillId: skill.id, size: 8, seed })
    : buildSession({ lang: pack.id, skillId: skill.id, size: 8, seed });

  return (
    <LessonPlayer
      lang={pack.id}
      skillId={skill.id}
      skillTitle={skill.title}
      languageName={pack.name}
      speechLocale={pack.speechLocale}
      summary={skill.summary}
      mix={mix}
      initialExercises={initialExercises}
    />
  );
}
