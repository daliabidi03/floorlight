import { Link, useSearchParams } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { formatDateTime } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePublishedStressTest, usePublishedStressTests } from "../hooks/usePublications";
import { useStressGuide } from "../hooks/useStressGuide";
import { SEVERITY_LABELS } from "../utils/analyses";
import { RunView } from "./terminal/RunView";
import { TerminalHeader } from "./terminal/TerminalHeader";
import { StressTransparency } from "./StressTransparency";

/**
 * Les stress tests publiés (EXT-138, ADR-089) : la liste, puis le test choisi en lecture seule, dans
 * la grammaire du terminal (EXT-223), avec la même transparence que pour l'analyste. Aucun réglage,
 * aucun lancement, ni les explications propres à l'auteur ; le choix est dans l'adresse (`?test=`),
 * qu'on peut partager. Le rapport PDF vient de la route en lecture seule.
 */
/** « 2 banques, toutes résistent », « 1 banque, elle résiste », « 1 sur 2 sous le minimum ». */
function resilienceOf(item: { banks: number; fragileBanks: number }): string {
  if (item.fragileBanks > 0) {
    return `${String(item.fragileBanks)} sur ${String(item.banks)} sous le minimum`;
  }
  return item.banks === 1
    ? "1 banque, elle résiste"
    : `${String(item.banks)} banques, toutes résistent`;
}

export function PublishedStressTestsPage() {
  const { publications, problem, retry } = usePublishedStressTests();
  const [params, setParams] = useSearchParams();
  const chosen = params.get("test") ?? publications?.[0]?.runId ?? null;
  const { published, problem: runProblem, retry: retryRun } = usePublishedStressTest(chosen);
  const timezone = usePreferencesStore((state) => state.timezone);
  const { guide } = useStressGuide();
  const canRun = useCurrentUser().hasPermission("stress_test:run");
  return (
    <div className="flex flex-col gap-6">
      <TerminalHeader
        title="Stress tests publiés"
        currentCrumb="Stress tests publiés"
        isPublished
        run={
          published === null
            ? null
            : {
                id: published.run.id,
                name: published.run.scenarioName,
                computedAt: published.run.computedAt,
              }
        }
      />
      {problem !== null && <ErrorState message={problem.detail} onRetry={retry} />}
      {publications === null && problem === null && <Skeleton className="h-40 w-full" />}
      {publications !== null && publications.length === 0 && (
        <div data-primary>
          {/* Sur une ligne (EXT-243) : le parcours de transparence reste au premier écran */}
          <EmptyState
            isCompact
            title="Aucun stress test publié pour l'instant"
            description={
              canRun
                ? "Ouvrez un de vos tests, puis publiez-le : tous pourront le lire ici."
                : "Quand un analyste publie un test, il apparaît ici. En attendant, voyez comment on le calcule."
            }
            action={
              canRun ? (
                <Link
                  to="/stress-testing"
                  className="font-medium text-accent-text underline underline-offset-2"
                >
                  Ouvrir mes stress tests
                </Link>
              ) : undefined
            }
          />
        </div>
      )}
      {publications !== null && publications.length > 0 && (
        <nav aria-label="Stress tests publiés">
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
            {publications.map((item) => (
              <li key={item.runId}>
                <button
                  type="button"
                  aria-current={item.runId === chosen ? "true" : undefined}
                  onClick={() => {
                    setParams({ test: item.runId });
                  }}
                  className={classNames(
                    "flex min-h-11 w-full min-w-0 flex-col justify-center gap-0.5 rounded-card border px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                    item.runId === chosen
                      ? "border-accent bg-surface-2"
                      : "border-border bg-surface-1 hover:bg-surface-2",
                  )}
                >
                  {/* Une publication sur deux lignes (EXT-243, partie C) : le verdict remonte */}
                  <span className="flex min-w-0 items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-medium text-text">{item.title}</span>
                    <span className="shrink-0 text-xs text-text-muted">
                      <span className="sr-only">Publié le </span>
                      {formatDateTime(item.publishedAt, timezone)}
                    </span>
                  </span>
                  <span className="truncate text-xs text-text-muted">
                    {item.scenarioName} · {SEVERITY_LABELS[item.severity]} ·{" "}
                    <span className="text-text">{resilienceOf(item)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {runProblem !== null && <ErrorState message={runProblem.detail} onRetry={retryRun} />}
      {/* La place du test choisi est gardée pendant sa lecture : la transparence, lue à part, ne
      descend plus sous les yeux (décalage relevé à 0,37 le 25/11, EXT-240) */}
      {chosen !== null && published === null && runProblem === null && (
        <div aria-busy="true" aria-label="Chargement du stress test publié">
          <Skeleton className="h-[48rem] w-full" />
        </div>
      )}
      {published !== null && (
        <RunView key={published.run.id} run={published.run} banks={[]} isReadOnly />
      )}
      {/* La même transparence que pour l'analyste (EXT-138) */}
      {guide !== null && <StressTransparency guide={guide} />}
    </div>
  );
}
