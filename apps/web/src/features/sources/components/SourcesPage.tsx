import { useScrollToHash } from "@/shared/lib/use-scroll-to-hash";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePublicSources } from "../hooks/usePublicSources";
import { groupSources } from "../utils/source-groups";
import { CreditsSection } from "./CreditsSection";
import { DataNatures } from "./DataNatures";
import { MethodList } from "./MethodList";
import { SourceGroupSection } from "./SourceGroupSection";
import { PagePurpose } from "@/shared/ui/PagePurpose";

const SKELETON_GROUPS = 3;

/**
 * Sources et méthodologie (ADR-029 D4) : ce qui est réel, différé, calculé ou simulé, et pourquoi ;
 * chaque source avec ce qu'elle fournit, sa fréquence, son retard, sa licence et son lien
 * officiel ; la méthode de chaque chiffre calculé par Floorlight ; les crédits. Page publique, lue
 * dans l'API.
 */
export function SourcesPage() {
  const { sources, hasError, retry } = usePublicSources();
  useScrollToHash(sources !== null);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-16 px-4 py-12 md:px-6 md:py-16">
      <header className="flex max-w-3xl flex-col gap-4">
        <h1 className="font-display text-[clamp(2.25rem,5vw,3.5rem)] leading-tight font-light tracking-[-0.03em] text-balance">
          Sources et méthodologie
        </h1>
        <PagePurpose />
        <p className="text-lg text-text-muted">
          D'où vient chaque chiffre de Floorlight, à quelle fréquence, sous quelle licence, et ce
          qui est calculé ou simulé.
        </p>
      </header>

      <DataNatures />

      <section aria-labelledby="sources" className="flex flex-col gap-6">
        <div className="flex max-w-3xl flex-col gap-2">
          <h2 id="sources" className="font-display text-2xl font-light">
            Les sources
          </h2>
          <p className="text-text-muted">
            Rangées par famille ; ouvrez-en une pour lire chaque source, sa licence et son lien.
          </p>
        </div>
        {sources !== null ? (
          <div className="border-b border-border">
            {groupSources(sources).map((group, index) => (
              <SourceGroupSection key={group.kind} group={group} isInitiallyOpen={index === 0} />
            ))}
          </div>
        ) : hasError ? (
          <ErrorState
            message="La liste des sources n'a pas pu être lue. Chaque écran cite toujours les siennes."
            onRetry={retry}
          />
        ) : (
          <div aria-busy="true" className="flex flex-col gap-6">
            {Array.from({ length: SKELETON_GROUPS }, (_, index) => (
              <Skeleton key={index} className="h-48 w-full" />
            ))}
          </div>
        )}
      </section>

      <MethodList />

      <CreditsSection />
    </div>
  );
}
