import { useScrollToHash } from "@/shared/lib/use-scroll-to-hash";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePublicSources } from "../hooks/usePublicSources";
import { groupSources } from "../utils/source-groups";
import { CreditsSection } from "./CreditsSection";
import { DataNatures } from "./DataNatures";
import { MethodList } from "./MethodList";
import { SourceGroupSection } from "./SourceGroupSection";
import { SectionNav } from "@/shared/ui/SectionNav";
import { PageHeader } from "@/shared/ui/PageHeader";

const SECTIONS = [
  { id: "natures", title: "Les badges" },
  { id: "sources", title: "Les sources" },
  { id: "methodes", title: "Les méthodes" },
  { id: "credits", title: "Les crédits" },
] as const;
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
    <div className="public-frame flex flex-col gap-16 py-12 md:py-16">
      <PageHeader title="Sources et méthodologie" />

      <SectionNav label="Sommaire des sources" sections={SECTIONS} topClassName="top-16" />

      <DataNatures />

      <section aria-labelledby="sources" className="flex flex-col gap-6">
        <div className="flex max-w-3xl flex-col gap-2">
          <h2 id="sources" className="font-display text-2xl font-normal">
            Les sources
          </h2>
          <p className="text-text-muted">Ouvrez une famille pour lire ses sources.</p>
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
