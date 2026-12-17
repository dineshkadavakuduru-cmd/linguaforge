import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonPlayer } from "@/components/lesson/LessonPlayer";
import { buildMixedSession, buildSession } from "@/lib/content/exercises";
import { getPack, getSkill } from "@/lib/content/packs";
import { seedFor } from "@/lib/content/seed";

interface LessonPageProps {
  // Next 16 hands route params and search params to the page as promises.
  params: Promise<{ lang: string; skillId: string }>;
  searchParams: Promise<{ mix?: string | string[] }>;
}

export async function generateMetadata({ params }: LessonPageProps): Promise<Metadata> {
  const { lang, skillId } = await params;
  const pack = getPack(lang);
  const skill = getSkill(lang, skillId);
  if (!pack || !skill) return { title: "Lesson not found" };
  return {
    title: `${skill.title} · ${pack.name}`,
    description: skill.summary,
    robots: { index: false, follow: false },
  };
}

export default async function LessonPage({ params, searchParams }: LessonPageProps) {
  const [{ lang, skillId }, query] = await Promise.all([params, searchParams]);
  const pack = getPack(lang);
  const skill = getSkill(lang, skillId);
  if (!pack || !skill) notFound();
  const mix = query.mix === "1" || (Array.isArray(query.mix) && query.mix.includes("1"));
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
