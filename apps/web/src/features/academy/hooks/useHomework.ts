import { useQueryClient } from "@tanstack/react-query";

import {
  getListHomeworkQueryKey,
  type HomeworkRequest,
  useArchiveHomework,
  useGetHomeworkResults,
  useGiveHomework,
  useListHomework,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";

/** Les devoirs, avec ma note calculée par core-api sur mes quiz (EXT-244). */
export function useHomework() {
  const query = useListHomework();
  return {
    homework: query.data?.status === 200 ? query.data.data.homework : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** Les notes de la classe pour un devoir, corrigées à la lecture. */
export function useHomeworkResults(homeworkId: string, includeTrialAccounts: boolean) {
  const query = useGetHomeworkResults(homeworkId, { includeTrialAccounts });
  return {
    results: query.data?.status === 200 ? query.data.data.results : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** Donner et archiver un devoir : permission `learning_content:manage`. */
export function useHomeworkChanges(onGiven: () => void) {
  const queryClient = useQueryClient();
  const refresh = () => void queryClient.invalidateQueries({ queryKey: getListHomeworkQueryKey() });
  const give = useGiveHomework({
    mutation: {
      onSuccess: () => {
        refresh();
        onGiven();
      },
    },
  });
  const archive = useArchiveHomework({ mutation: { onSuccess: refresh } });
  return {
    give: (request: HomeworkRequest) => {
      give.mutate({ data: request });
    },
    isGiving: give.isPending,
    giveProblem: give.error === null ? null : toProblem(give.error).detail,
    resetGive: give.reset,
    archive: (homeworkId: string) => {
      archive.mutate({ homeworkId });
    },
    isArchiving: archive.isPending,
    archiveProblem: archive.error === null ? null : toProblem(archive.error).detail,
  };
}
