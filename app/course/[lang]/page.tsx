import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CourseClient } from "@/components/course/CourseClient";
import { getPack } from "@/lib/content/packs";

interface CoursePageProps {
  params: Promise<{ lang: string }>;
}

export async function generateMetadata({ params }: CoursePageProps): Promise<Metadata> {
  const { lang } = await params;
  const pack = getPack(lang);
  if (!pack) return { title: "Course not found" };
  return {
    title: `${pack.name} path`,
    description: `Every unit in the ${pack.name} course, from A1 to B1.`,
    robots: { index: false, follow: false },
  };
}

export default async function CoursePage({ params }: CoursePageProps) {
  const { lang } = await params;
  const pack = getPack(lang);
  if (!pack) notFound();
  return <CourseClient lang={pack.id} />;
}
