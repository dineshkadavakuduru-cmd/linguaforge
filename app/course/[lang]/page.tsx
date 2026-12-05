import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CourseClient } from "@/components/course/CourseClient";
import { getPack } from "@/lib/content/packs";

interface CoursePageProps {
  params: { lang: string };
}

export function generateMetadata({ params }: CoursePageProps): Metadata {
  const pack = getPack(params.lang);
  if (!pack) return { title: "Course not found" };
  return {
    title: `${pack.name} path`,
    description: `Every unit in the ${pack.name} course, from A1 to B1.`,
    robots: { index: false, follow: false },
  };
}

export default function CoursePage({ params }: CoursePageProps) {
  const pack = getPack(params.lang);
  if (!pack) notFound();
  return <CourseClient lang={pack.id} />;
}
