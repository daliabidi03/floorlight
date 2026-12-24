import type { HomeworkResultResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { DataTable } from "@/shared/ui/DataTable";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useHomeworkResults } from "../hooks/useHomework";
import { gradeText, handedInText } from "../utils/homework-text";

/** Les notes de la classe pour un devoir (EXT-244) : corrigées par les quiz, aucune copie à relire. */
export function HomeworkResults({
  homeworkId,
  title,
  lessonCount,
  includeTrialAccounts,
}: {
  homeworkId: string;
  title: string;
  lessonCount: number;
  includeTrialAccounts: boolean;
}) {
  const { results, error, retry } = useHomeworkResults(homeworkId, includeTrialAccounts);
  if (error !== null) {
    return <ErrorState message={toProblem(error).detail} onRetry={retry} />;
  }
  if (results === null) {
    return <Skeleton className="h-40 w-full" />;
  }
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-text-muted">{handedInText(results)}</p>
      <DataTable<HomeworkResultResponse>
        caption={`Notes du devoir ${title}`}
        rows={results}
        getRowId={(result) => result.userId}
        emptyState={<p className="text-sm text-text-muted">Aucun apprenant pour l'instant.</p>}
        columns={[
          { key: "learner", header: "Apprenant", render: (result) => result.displayName },
          {
            key: "submitted",
            header: "Quiz rendus",
            isNumeric: true,
            render: (result) => `${String(result.grade.submittedCount)} sur ${String(lessonCount)}`,
          },
          {
            key: "grade",
            header: "Note",
            isNumeric: true,
            render: (result) => gradeText(result.grade),
          },
        ]}
      />
    </div>
  );
}
