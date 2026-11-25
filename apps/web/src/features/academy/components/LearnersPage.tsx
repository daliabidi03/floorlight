import { Download, TriangleAlert, Users } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { formatDateTime, formatNumber } from "@/shared/i18n/format";
import type { LearnerResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { learnerPath } from "@/shared/lib/academy-links";
import { downloadCsv, toCsv } from "@/shared/lib/csv";
import { normalizeForSearch } from "@/shared/lib/search-text";
import { Button } from "@/shared/ui/Button";
import { type DataTableColumn, DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TextField } from "@/shared/ui/TextField";
import { WorkspaceHeader } from "@/shared/ui/WorkspaceHeader";

import { useClassroomOverview, useLearners } from "../hooks/useLearners";
import {
  type ActivityFilter,
  byRecentActivity,
  filterLearners,
  isActive,
} from "../utils/learner-activity";

/** Sans fenêtre lue (indicateurs en panne), celle de core-api, `ClassroomOverview`. */
const FALLBACK_WINDOW_DAYS = 7;
/** Dix lignes par page : toutes tiennent dans la zone du tableau, sans défilement caché. */
const PAGE_SIZE = 10;
const CSV_FILE_NAME = "suivi-des-apprenants.csv";

function columnsOf(
  windowDays: number,
  strugglingIds: ReadonlySet<string>,
  now: Date,
): DataTableColumn<LearnerResponse>[] {
  return [
    {
      key: "displayName",
      header: "Apprenant",
      render: (row) => (
        // Sur une ligne : la colonne figée s'élargit plutôt que d'allonger la ligne
        <span className="flex items-center gap-2 whitespace-nowrap">
          <Link to={learnerPath(row.userId)} className="font-medium text-accent-text underline">
            {row.displayName}
          </Link>
          {row.isDemo && <span className="text-xs text-text-muted">Démonstration</span>}
          {strugglingIds.has(row.userId) && (
            <span className="inline-flex items-center gap-1 rounded-full border border-warning/60 px-2 py-0.5 text-xs text-text">
              <TriangleAlert size={12} aria-hidden="true" />
              En difficulté
            </span>
          )}
        </span>
      ),
      sortValue: (row) => row.displayName,
      csvValue: (row) => row.displayName,
    },
    // L'activité d'abord (ce qu'il fait), puis la réussite (ce qu'il valide)
    {
      key: "lastActivity",
      header: "Dernière activité",
      render: (row) =>
        row.lastActivityAt === null ? (
          <span className="whitespace-nowrap text-text-muted">Rien encore</span>
        ) : (
          // Sur une ligne : la date ne se coupe pas, la ligne garde sa hauteur (dix lignes tiennent)
          <span className="flex items-center gap-2 whitespace-nowrap">
            {formatDateTime(row.lastActivityAt)}
            {isActive(row, windowDays, now) && (
              <span className="rounded-full border border-gain/50 px-2 py-0.5 text-xs text-gain-text">
                Actif
              </span>
            )}
          </span>
        ),
      sortValue: (row) => row.lastActivityAt ?? "",
      csvValue: (row) => row.lastActivityAt ?? "",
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
  ];
}

/** Un indicateur de la classe, compact : le chiffre, son nom, ce qu'il compte. */
function ClassroomFigure({
  label,
  value,
  context,
}: {
  label: string;
  value: number;
  context: string;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-text-muted">{label}</dt>
      <dd className="flex flex-col">
        <span className="font-numeric text-2xl text-text">{formatNumber(value, 0)}</span>
        <span className="text-xs text-text-muted">{context}</span>
      </dd>
    </div>
  );
}

/**
 * Suivi des apprenants (ADR-027 D5, EXT-239 § 7, permission learner_progress:read) : en tête,
 * le nombre d'apprenants et l'export CSV des lignes affichées ; une rangée compacte des
 * indicateurs que core-api calcule (actifs sur sa fenêtre, en difficulté) ; puis la recherche et
 * le filtre d'activité, avec le nombre de résultats ; puis le tableau, chaque apprenant sous son
 * pseudonyme, jamais son adresse, l'activité d'abord puis la réussite, le plus récemment actif en
 * tête ; sa progression détaillée sur sa page.
 */
export function LearnersPage() {
  const { learners, error, retry } = useLearners();
  const overview = useClassroomOverview();
  const [query, setQuery] = useState("");
  const [activity, setActivity] = useState<ActivityFilter>("ALL");
  const [now] = useState(() => new Date());
  const windowDays = overview.overview?.activeWindowDays ?? FALLBACK_WINDOW_DAYS;
  const strugglingIds = new Set(
    overview.overview?.struggling.map((learner) => learner.userId) ?? [],
  );
  const shown = byRecentActivity(
    filterLearners(learners ?? [], {
      query,
      activity,
      windowDays,
      strugglingIds,
      now,
      normalize: normalizeForSearch,
    }),
  );
  const columns = columnsOf(windowDays, strugglingIds, now);
  const isFiltered = query !== "" || activity !== "ALL";
  const total = overview.overview?.learnerCount ?? null;
  const exportShown = () => {
    const csvColumns = columns.map((column) => ({
      header: column.header,
      value: (row: LearnerResponse) => column.csvValue?.(row) ?? "",
    }));
    downloadCsv(CSV_FILE_NAME, toCsv(csvColumns, shown));
  };
  return (
    <div className="flex flex-col gap-6">
      <WorkspaceHeader
        trail={[{ label: "Formation" }, { label: "Suivi des apprenants" }]}
        icon={<Users size={30} />}
        iconTone="info"
        title="Suivi des apprenants"
        description="Consultez la progression et l'activité pédagogique des apprenants. Seul le pseudonyme de chaque apprenant est montré."
        badges={
          total === null ? undefined : (
            <span className="rounded-full border border-border px-2.5 py-0.5 text-xs text-text-muted">
              {formatNumber(total, 0)} {total > 1 ? "apprenants" : "apprenant"}
            </span>
          )
        }
        actions={
          <Button
            icon={<Download size={16} aria-hidden="true" />}
            disabled={learners === null || shown.length === 0}
            onClick={exportShown}
          >
            Exporter en CSV
          </Button>
        }
      />
      {/* Les indicateurs calculés par core-api seulement (EXT-239 § 7.3), en une rangée compacte :
          aucun taux ni moyenne inventés, aucune somme refaite à l'écran */}
      <section aria-label="La classe en un coup d'œil">
        {overview.error !== null && overview.overview === null ? (
          <ErrorState
            title="Indicateurs indisponibles"
            message={toProblem(overview.error).detail}
            onRetry={overview.retry}
          />
        ) : overview.overview === null ? (
          <Skeleton className="h-20 w-full" />
        ) : (
          <dl className="grid grid-cols-2 gap-4 rounded-card border border-border bg-surface-1 px-5 py-4 sm:w-fit sm:grid-cols-[repeat(2,minmax(0,16rem))] sm:gap-x-10">
            <ClassroomFigure
              label="Actifs"
              value={overview.overview.activeLearnerCount}
              context={`lecture, quiz ou exercice ces ${String(overview.overview.activeWindowDays)} derniers jours`}
            />
            <ClassroomFigure
              label="En difficulté"
              value={overview.overview.struggling.length}
              context={`au moins ${String(overview.overview.strugglingFailedQuizzes)} quiz tentés sans réussite`}
            />
          </dl>
        )}
      </section>
      {error !== null && (
        <ErrorState
          message={toProblem(error).detail}
          correlationId={toProblem(error).correlationId}
          onRetry={retry}
        />
      )}
      <section
        aria-labelledby="apprenants-titre"
        className="flex flex-col gap-4 rounded-card border border-border bg-surface-1 p-4 sm:p-5"
      >
        <h2 id="apprenants-titre" className="text-lg font-semibold text-text">
          Apprenants
        </h2>
        <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
          <div className="w-full md:max-w-72">
            <TextField
              label="Rechercher un apprenant"
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
            />
          </div>
          {/* Sans rétrécir : la commande garde ses choix sur une ligne */}
          <div className="shrink-0">
            <SegmentedControl<ActivityFilter>
              label="Activité"
              value={activity}
              onChange={setActivity}
              options={[
                { value: "ALL", label: "Tous" },
                { value: "ACTIVE", label: `Actifs (${String(windowDays)} j)` },
                { value: "INACTIVE", label: "Inactifs" },
                ...(strugglingIds.size > 0
                  ? [{ value: "STRUGGLING" as const, label: "En difficulté" }]
                  : []),
              ]}
            />
          </div>
          {isFiltered && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setQuery("");
                setActivity("ALL");
              }}
            >
              Réinitialiser
            </Button>
          )}
        </div>
        <p aria-live="polite" className="text-sm text-text">
          {learners === null
            ? "Chargement…"
            : `${formatNumber(shown.length, 0)} ${shown.length > 1 ? "apprenants affichés" : "apprenant affiché"}${isFiltered ? ` sur ${formatNumber(learners.length, 0)}` : ""}, le plus récemment actif en tête ; l'export reprend ces lignes.`}
        </p>
        {learners === null && error === null ? (
          <Skeleton className="h-72 w-full" />
        ) : (
          <DataTable
            caption="Apprenants et leur apprentissage"
            columns={columns}
            rows={shown}
            getRowId={(row) => row.userId}
            pageSize={PAGE_SIZE}
            hasCardsOnPhone
            hasStickyFirstColumn
            emptyState={
              <EmptyState
                title="Aucun apprenant ne correspond"
                description={
                  isFiltered
                    ? "Changez la recherche ou le filtre, ou réinitialisez-les."
                    : "Chaque client inscrit apparaît ici."
                }
              />
            }
          />
        )}
      </section>
    </div>
  );
}
