import { useQueryClient } from "@tanstack/react-query";

import {
  type ExerciseRequest,
  getGetLessonContentQueryKey,
  type LessonDetailResponse,
  type LessonFields,
  type QuestionRequest,
  useAddQuizQuestion,
  useArchiveExerciseContent,
  useArchiveLessonContent,
  useArchiveQuizQuestion,
  useCreateExerciseContent,
  useCreateLessonContent,
  useGetLessonContent,
  usePublishLessonContent,
  useReplaceQuizQuestion,
  useRestoreExerciseContent,
  useUpdateExerciseContent,
  useUpdateLessonContent,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";

import { useContentRefresh } from "./useLearningContents";

/** Une leçon telle que le formateur l'édite (ADM-03) ; rien n'est lu pour une nouvelle leçon. */
export function useLessonContent(slug: string | null) {
  const query = useGetLessonContent(slug ?? "", { query: { enabled: slug !== null } });
  return {
    lesson: query.data?.status === 200 ? query.data.data : null,
    isLoading: slug !== null && query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/**
 * Chaque geste sur une leçon, ses questions et ses exercices (ADR-027) : la réponse du serveur est
 * la leçon à jour, posée aussitôt dans le cache ; la liste se relit.
 */
export function useLessonChanges(onCreated: (lesson: LessonDetailResponse) => void) {
  const queryClient = useQueryClient();
  const refresh = useContentRefresh();
  const show = (response: { data: LessonDetailResponse; status: number }) => {
    if (response.status === 200 || response.status === 201) {
      queryClient.setQueryData(getGetLessonContentQueryKey(response.data.slug), {
        data: response.data,
        status: 200,
        headers: new Headers(),
      });
    }
    refresh();
  };
  const options = { mutation: { onSuccess: show } };
  const create = useCreateLessonContent({
    mutation: {
      onSuccess: (response) => {
        show(response);
        onCreated(response.data);
      },
    },
  });
  const update = useUpdateLessonContent(options);
  const publish = usePublishLessonContent(options);
  const archive = useArchiveLessonContent(options);
  const addQuestion = useAddQuizQuestion(options);
  const replaceQuestion = useReplaceQuizQuestion(options);
  const archiveQuestion = useArchiveQuizQuestion(options);
  const createExercise = useCreateExerciseContent(options);
  const updateExercise = useUpdateExerciseContent(options);
  const archiveExercise = useArchiveExerciseContent(options);
  const restoreExercise = useRestoreExerciseContent(options);
  const all = [
    create,
    update,
    publish,
    archive,
    addQuestion,
    replaceQuestion,
    archiveQuestion,
    createExercise,
    updateExercise,
    archiveExercise,
    restoreExercise,
  ];
  const failed = all.find((mutation) => mutation.error !== null);
  return {
    create: (level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED", lesson: LessonFields) => {
      create.mutate({ data: { level, lesson } });
    },
    update: (slug: string, version: number, lesson: LessonFields) => {
      update.mutate({ slug, data: { version, lesson } });
    },
    publish: (slug: string) => {
      publish.mutate({ slug });
    },
    archive: (slug: string) => {
      archive.mutate({ slug });
    },
    saveQuestion: (
      slug: string,
      position: number | null,
      question: QuestionRequest,
      onSaved: () => void,
    ) => {
      if (position === null) {
        addQuestion.mutate({ slug, data: question }, { onSuccess: onSaved });
      } else {
        replaceQuestion.mutate({ slug, position, data: question }, { onSuccess: onSaved });
      }
    },
    archiveQuestion: (slug: string, position: number) => {
      archiveQuestion.mutate({ slug, position });
    },
    saveExercise: (
      slug: string,
      code: string | null,
      exercise: ExerciseRequest,
      onSaved: () => void,
    ) => {
      if (code === null) {
        createExercise.mutate({ slug, data: exercise }, { onSuccess: onSaved });
      } else {
        updateExercise.mutate({ code, data: exercise }, { onSuccess: onSaved });
      }
    },
    setExerciseArchived: (code: string, isArchived: boolean) => {
      if (isArchived) {
        archiveExercise.mutate({ code });
      } else {
        restoreExercise.mutate({ code });
      }
    },
    isSaving: all.some((mutation) => mutation.isPending),
    problem: failed === undefined ? null : toProblem(failed.error).detail,
    reset: () => {
      all.forEach((mutation) => {
        mutation.reset();
      });
    },
  };
}
