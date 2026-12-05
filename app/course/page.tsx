"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useLearner } from "@/components/providers/LearnerProvider";
import { PageSkeleton } from "@/components/ui/PageSkeleton";

export default function CourseIndexPage() {
  const router = useRouter();
  const { state, ready } = useLearner();

  useEffect(() => {
    if (!ready) return;
    router.replace(`/course/${state.settings.activeLanguages[0] ?? "es"}`);
  }, [ready, state.settings.activeLanguages, router]);

  return <PageSkeleton label="Opening your course" />;
}
