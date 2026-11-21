import { useSearchParams } from "react-router";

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
export function PublishedStressTestsPage() {
  const { publications, problem, retry } = usePublishedStressTests();
  const [params, setParams] = useSearchParams();
  const chosen = params.get("test") ?? publications?.[0]?.runId ?? null;
  const { published } = usePublishedStressTest(chosen);
  const timezone = usePreferencesStore((state) => state.timezone);
  const { guide } = useStressGuide();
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
        <EmptyState
          title="Aucun stress test publié pour l'instant"
          description="Quand un analyste publie un de ses tests, il apparaît ici, en lecture seule."
        />
      )}
      {publications !== null && publications.length > 0 && (
        <nav aria-label="Stress tests publiés">
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {publications.map((item) => (
              <li key={item.runId}>
                <button
                  type="button"
                  aria-current={item.runId === chosen ? "true" : undefined}
                  onClick={() => {
                    setParams({ test: item.runId });
                  }}
                  className={classNames(
                    "flex w-full flex-col gap-1 rounded-card border p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                    item.runId === chosen
                      ? "border-accent bg-surface-2"
                      : "border-border bg-surface-1 hover:bg-surface-2",
                  )}
                >
                  <span className="font-medium text-text">{item.title}</span>
                  <span className="text-sm text-text-muted">
                    {item.scenarioName} · {SEVERITY_LABELS[item.severity]}
                  </span>
                  <span className="text-sm text-text">
                    {item.fragileBanks === 0
                      ? `${String(item.banks)} banques, toutes résistent`
                      : `${String(item.fragileBanks)} sur ${String(item.banks)} sous le minimum`}
                  </span>
                  <span className="text-xs text-text-muted">
                    Publié le {formatDateTime(item.publishedAt, timezone)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {published !== null && (
        <RunView key={published.run.id} run={published.run} banks={[]} isReadOnly />
      )}
      {/* La même transparence que pour l'analyste (EXT-138) */}
      {guide !== null && <StressTransparency guide={guide} />}
    </div>
  );
}
