import { useQueryClient } from "@tanstack/react-query";

import {
  getGetGlossaryQueryKey,
  getListCoursesQueryKey,
  getListLessonContentsQueryKey,
  getGetLearningContentCatalogueQueryKey,
  useGetGlossary,
  useGetLearningContentCatalogue,
  useListLessonContents,
  useMoveLessonContent,
  useUpdateCourse,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";

/** Après un changement : la liste du formateur, le catalogue et les parcours des élèves se relisent. */
export function useContentRefresh() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: getListLessonContentsQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getGetLearningContentCatalogueQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getListCoursesQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getGetGlossaryQueryKey() });
  };
}

/** Toutes les leçons, brouillons et archivées comprises, et le catalogue de l'éditeur (ADM-03). */
export function useLearningContents() {
  const lessons = useListLessonContents();
  const catalogue = useGetLearningContentCatalogue();
  return {
    lessons: lessons.data?.status === 200 ? lessons.data.data.lessons : null,
    catalogue: catalogue.data?.status === 200 ? catalogue.data.data : null,
    error: lessons.error ?? catalogue.error,
    retry: () => {
      void lessons.refetch();
      void catalogue.refetch();
    },
  };
}

/** Les mots du glossaire central, proposés à l'éditeur (EXT-08). */
export function useGlossaryOptions() {
  const glossary = useGetGlossary();
  const terms = glossary.data?.status === 200 ? glossary.data.data.terms : [];
  return terms.map((term) => ({ value: term.code, label: `${term.term} (${term.code})` }));
}

/** Monter ou descendre une leçon, modifier un parcours : la liste se relit ensuite. */
export function useLessonOrder() {
  const refresh = useContentRefresh();
  const move = useMoveLessonContent({ mutation: { onSuccess: refresh } });
  const course = useUpdateCourse({ mutation: { onSuccess: refresh } });
  const error = move.error ?? course.error;
  return {
    move: (slug: string, direction: "UP" | "DOWN") => {
      move.mutate({ slug, data: { direction } });
    },
    movingSlug: move.isPending ? move.variables.slug : null,
    updateCourse: (
      level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED",
      title: string,
      summary: string,
      onSaved: () => void,
    ) => {
      course.mutate({ level, data: { title, summary } }, { onSuccess: onSaved });
    },
    isSavingCourse: course.isPending,
    problem: error === null ? null : toProblem(error).detail,
  };
}
