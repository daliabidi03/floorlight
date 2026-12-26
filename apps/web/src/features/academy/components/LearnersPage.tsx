import { Download, TriangleAlert, Users } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";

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
import { TogglePill } from "@/shared/ui/TogglePill";
import { WorkspaceHeader } from "@/shared/ui/WorkspaceHeader";

import { useClassroomOverview, useLearners } from "../hooks/useLearners";
import {
  type ActivityFilter,
  byRecentActivity,
  filterLearners,
  isActive,
} from "../utils/learner-activity";
import { HomeworkManager } from "./HomeworkManager";

/** Dix lignes par page : toutes tiennent dans la zone du tableau, sans défilement caché. */
const PAGE_SIZE = 10;
const CSV_FILE_NAME = "suivi-des-apprenants.csv";
// « ?comptes=tous » : les comptes de démonstration et d'essai avec les clients réels (EXT-242)
const TRIAL_ACCOUNTS_PARAMETER = "comptes";
const TRIAL_ACCOUNTS_SHOWN = "tous";
const TRIAL_ACCOUNTS_HIDDEN = "reels";

function columnsOf(
  /** La fenêtre d'activité de core-api ; `null` tant qu'elle n'est pas lue (pas d'« Actif »). */
  windowDays: number | null,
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
            <span className="font-numeric font-medium text-text">
              {formatDateTime(row.lastActivityAt)}
            </span>
            {windowDays !== null && isActive(row, windowDays, now) && (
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
  onShow,
}: {
  label: string;
  /** `null` pendant la lecture : la même place, un squelette à la place du chiffre. */
  value: number | null;
  context: string | null;
  /** Montre ces apprenants dans le tableau ; absent quand il n'y en a aucun (EXT-250). */
  onShow?: (() => void) | undefined;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-text-muted">{label}</dt>
      <dd className="flex flex-col">
        {value === null ? (
          <Skeleton className="my-1 h-6 w-12" />
        ) : (
          <span className="font-numeric text-2xl text-text">{formatNumber(value, 0)}</span>
        )}
        {context === null ? (
          // Deux lignes au téléphone, une au-delà : la hauteur de la phrase qu'il remplace
          <Skeleton className="h-8 w-40 sm:h-4 sm:w-48" />
        ) : (
          <span className="text-xs text-text-muted">{context}</span>
        )}
        {onShow !== undefined && (
          <button
            type="button"
            aria-label={`Voir la liste : ${label}`}
            onClick={onShow}
            className="mt-1 self-start text-sm font-medium text-accent-text underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Voir la liste
          </button>
        )}
      </dd>
    </div>
  );
}

const ACTIVITY_OF_PARAMETER: Partial<Record<string, ActivityFilter>> = {
  actifs: "ACTIVE",
  difficulte: "STRUGGLING",
};

/**
 * Suivi des apprenants (ADR-027 D5, EXT-239 § 7, permission learner_progress:read) : en tête,
 * le nombre d'apprenants et l'export CSV des lignes affichées ; une rangée compacte des
 * indicateurs que core-api calcule (actifs sur sa fenêtre, en difficulté) ; puis la recherche et
 * le filtre d'activité, avec le nombre de résultats ; puis le tableau, chaque apprenant sous son
 * pseudonyme, jamais son adresse, l'activité d'abord puis la réussite, le plus récemment actif en
 * tête ; sa progression détaillée sur sa page.
 */
export function LearnersPage() {
  // Les comptes de démonstration et d'essai, absents par défaut comme dans les statistiques, se
  // montrent sur demande ; le choix est gardé dans l'adresse (EXT-242)
  const [params, setParams] = useSearchParams();
  const requested = params.get(TRIAL_ACCOUNTS_PARAMETER);
  // Aucun client réel encore : la page s'ouvre sur les comptes d'essai, et le dit (EXT-244)
  const real = useLearners(false);
  const isFallback = requested === null && real.learners?.length === 0;
  const includeTrialAccounts = requested === TRIAL_ACCOUNTS_SHOWN || isFallback;
  const setIncludeTrialAccounts = (isShown: boolean) => {
    const next = new URLSearchParams(params);
    next.set(TRIAL_ACCOUNTS_PARAMETER, isShown ? TRIAL_ACCOUNTS_SHOWN : TRIAL_ACCOUNTS_HIDDEN);
    setParams(next, { replace: true });
  };
  const { learners, error, retry } = useLearners(includeTrialAccounts);
  const overview = useClassroomOverview(includeTrialAccounts);
  const [query, setQuery] = useState("");
  // Un raccourci du tableau de bord ouvre la liste déjà filtrée (« ?filtre= »)
  const [activity, setActivity] = useState<ActivityFilter>(
    () => ACTIVITY_OF_PARAMETER[params.get("filtre") ?? ""] ?? "ALL",
  );
  const [now] = useState(() => new Date());
  // La fenêtre d'activité vient de core-api : sans elle, ni filtre ni étiquette d'activité
  const windowDays = overview.overview?.activeWindowDays ?? null;
  const strugglingIds = new Set(
    overview.overview?.struggling.map((learner) => learner.userId) ?? [],
  );
  const shown = byRecentActivity(
    filterLearners(learners ?? [], {
      query,
      activity,
      // Sans fenêtre lue, les filtres Actifs et Inactifs ne sont pas proposés : 0 n'est jamais lu
      windowDays: windowDays ?? 0,
      strugglingIds,
      now,
      normalize: normalizeForSearch,
    }),
  );
  const columns = columnsOf(windowDays, strugglingIds, now);
  const isFiltered = query !== "" || activity !== "ALL" || requested === TRIAL_ACCOUNTS_SHOWN;
  const total = overview.overview?.learnerCount ?? null;
  // Un chiffre mène aux apprenants qu'il compte ; à zéro, il n'y a rien à montrer
  const showOnly = (filter: ActivityFilter, count: number | undefined) =>
    count === undefined || count === 0
      ? undefined
      : () => {
          setQuery("");
          setActivity(filter);
        };
  const exportShown = () => {
    const csvColumns = columns.map((column) => ({
      header: column.header,
      value: (row: LearnerResponse) => column.csvValue?.(row) ?? "",
    }));
    downloadCsv(CSV_FILE_NAME, toCsv(csvColumns, shown));
  };
  return (
    <div className="flex flex-col gap-4">
      <WorkspaceHeader
        trail={[{ label: "Formation" }, { label: "Suivi des apprenants" }]}
        icon={<Users size={30} />}
        iconTone="info"
        title="Suivi des apprenants"
        description="Consultez la progression et l'activité pédagogique des apprenants. Seul le pseudonyme de chaque apprenant est montré."
        badges={
          // Sa place est gardée pendant la lecture : l'en-tête ne pousse pas la page (EXT-239)
          total === null ? (
            overview.error === null ? (
              <Skeleton className="h-6 w-28 rounded-full" />
            ) : undefined
          ) : (
            <span className="rounded-full border border-border px-2.5 py-0.5 text-xs text-text-muted">
              {formatNumber(total, 0)} {total > 1 ? "apprenants" : "apprenant"}
            </span>
          )
        }
        actions={
          <Button
            variant="secondary"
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
        ) : (
          // La même rangée pendant la lecture, chiffres en squelette : rien ne bouge à l'arrivée
          <dl className="grid grid-cols-2 divide-x divide-border rounded-card border border-border bg-surface-1 py-2.5 [&>div]:px-4">
            <ClassroomFigure
              label="Actifs"
              value={overview.overview?.activeLearnerCount ?? null}
              context={
                overview.overview === null
                  ? null
                  : `connexion, action ou leçon ces ${String(overview.overview.activeWindowDays)} derniers jours`
              }
              onShow={showOnly("ACTIVE", overview.overview?.activeLearnerCount)}
            />
            <ClassroomFigure
              label="En difficulté"
              value={overview.overview?.struggling.length ?? null}
              context={
                overview.overview === null
                  ? null
                  : `au moins ${String(overview.overview.strugglingFailedQuizzes)} quiz tentés sans réussite`
              }
              onShow={showOnly("STRUGGLING", overview.overview?.struggling.length)}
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
        data-primary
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
                ...(windowDays === null
                  ? []
                  : [
                      { value: "ACTIVE" as const, label: `Actifs (${String(windowDays)} j)` },
                      { value: "INACTIVE" as const, label: "Inactifs" },
                    ]),
                ...(strugglingIds.size > 0
                  ? [{ value: "STRUGGLING" as const, label: "En difficulté" }]
                  : []),
              ]}
            />
          </div>
          <TogglePill
            label="Inclure démos, essais"
            isPressed={includeTrialAccounts}
            onChange={setIncludeTrialAccounts}
          />
          {isFiltered && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setQuery("");
                setActivity("ALL");
                setIncludeTrialAccounts(false);
              }}
            >
              Réinitialiser
            </Button>
          )}
        </div>
        <p aria-live="polite" className="text-sm text-text">
          {isFallback &&
            "Aucun client réel pour le moment : voici les comptes de démonstration et d'essai. "}
          {learners === null
            ? "Chargement…"
            : `${formatNumber(shown.length, 0)} ${shown.length > 1 ? "apprenants affichés" : "apprenant affiché"}${isFiltered ? ` sur ${formatNumber(learners.length, 0)}` : ""}${includeTrialAccounts ? "" : ", hors démos et essais"}, le plus récemment actif en tête ; l'export reprend ces lignes.`}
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
            // Le plus récemment actif en tête (ADR-106 D16), dit sur la colonne
            initialSort={{ key: "lastActivity", direction: "descending" }}
            hasCardsOnPhone
            hasStickyFirstColumn
            emptyState={
              <EmptyState
                isCompact
                title="Aucun apprenant ne correspond"
                description={
                  isFiltered
                    ? "Changez la recherche ou le filtre, ou réinitialisez-les."
                    : "Chaque apprenant inscrit apparaît ici."
                }
              />
            }
          />
        )}
      </section>
      <HomeworkManager includeTrialAccounts={includeTrialAccounts} />
    </div>
  );
}
