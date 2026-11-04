import { useState } from "react";
import { Link } from "react-router";

import { formatDateTime } from "@/shared/i18n/format";
import type { LearnerResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { learnerPath } from "@/shared/lib/academy-links";
import { normalizeForSearch } from "@/shared/lib/search-text";
import { Card } from "@/shared/ui/Card";
import { type DataTableColumn, DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TextField } from "@/shared/ui/TextField";

import { useLearners } from "../hooks/useLearners";

const COLUMNS: DataTableColumn<LearnerResponse>[] = [
  {
    key: "displayName",
    header: "Élève",
    render: (row) => (
      <span className="flex flex-wrap items-center gap-2">
        <Link to={learnerPath(row.userId)} className="font-medium text-accent-text underline">
          {row.displayName}
        </Link>
        {row.isDemo && <span className="text-xs text-text-muted">Démonstration</span>}
      </span>
    ),
    sortValue: (row) => row.displayName,
    csvValue: (row) => row.displayName,
  },
  {
    key: "lessonsRead",
    header: "Leçons lues",
    isNumeric: true,
    render: (row) => row.lessonsRead,
    sortValue: (row) => row.lessonsRead,
    csvValue: (row) => String(row.lessonsRead),
  },
  {
    key: "quizzes",
    header: "Quiz réussis",
    isNumeric: true,
    render: (row) => row.lessonQuizzesPassed,
    sortValue: (row) => row.lessonQuizzesPassed,
    csvValue: (row) => String(row.lessonQuizzesPassed),
  },
  {
    key: "evaluations",
    header: "Évaluations réussies",
    isNumeric: true,
    render: (row) => row.evaluationsPassed,
    sortValue: (row) => row.evaluationsPassed,
    csvValue: (row) => String(row.evaluationsPassed),
  },
  {
    key: "exercises",
    header: "Exercices réussis",
    isNumeric: true,
    render: (row) => row.exercisesPassed,
    sortValue: (row) => row.exercisesPassed,
    csvValue: (row) => String(row.exercisesPassed),
  },
  {
    key: "lastActivity",
    header: "Dernière activité",
    render: (row) =>
      row.lastActivityAt === null ? "Rien encore" : formatDateTime(row.lastActivityAt),
    sortValue: (row) => row.lastActivityAt ?? "",
    csvValue: (row) => row.lastActivityAt ?? "",
  },
];

/**
 * Suivi des apprenants (ADR-027 D5, permission learner_progress:read) : chaque élève sous son
 * pseudonyme, jamais son adresse, avec ce qu'il a lu, réussi et quand ; puis sa progression.
 */
export function LearnersPage() {
  const { learners, error, retry } = useLearners();
  const [query, setQuery] = useState("");
  const shown = (learners ?? []).filter((learner) =>
    normalizeForSearch(learner.displayName).includes(normalizeForSearch(query)),
  );
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Où en sont mes élèves ?"
        description="Leçons lues, quiz, évaluations et exercices réussis, comptés sur l'historique de chacun ; les plus récemment actifs d'abord. Seul le pseudonyme est montré."
      />
      {error !== null && (
        <ErrorState
          message={toProblem(error).detail}
          correlationId={toProblem(error).correlationId}
          onRetry={retry}
        />
      )}
      <Card title="Élèves">
        <div className="mb-4 w-full max-w-72">
          <TextField
            label="Rechercher un élève"
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
          />
        </div>
        {learners === null && error === null ? (
          <Skeleton className="h-72 w-full" />
        ) : (
          <DataTable
            caption="Élèves et leur apprentissage"
            columns={COLUMNS}
            rows={shown}
            getRowId={(row) => row.userId}
            pageSize={20}
            csvFileName="suivi-des-apprenants"
            emptyState={
              <EmptyState
                title="Aucun élève ne correspond"
                description="Changez la recherche : chaque client inscrit apparaît ici."
              />
            }
          />
        )}
      </Card>
    </div>
  );
}
