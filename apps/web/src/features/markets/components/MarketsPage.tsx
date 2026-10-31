import { toProblem } from "@/shared/lib/api/problem";
import { useScrollToHash } from "@/shared/lib/use-scroll-to-hash";
import { ErrorState } from "@/shared/ui/ErrorState";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { PageHeader } from "@/shared/ui/PageHeader";

import { useInstrumentCatalogue } from "../hooks/useInstrumentCatalogue";
import { useMarketFeedStatus } from "../hooks/useMarketFeedStatus";
import { useMarketStatuses } from "../hooks/useMarketStatuses";
import { DataModeBadge } from "./DataModeBadge";
import { EconomicCalendarCard } from "./EconomicCalendarCard";
import { MacroIndicatorsCard } from "./MacroIndicatorsCard";
import { MarketsCatalogue } from "./MarketsCatalogue";
import { NewsCard } from "./NewsCard";

/**
 * Marchés (UI-06, OBJ-02, OBJ-03, TRD-01) : les instruments des 4 classes d'actifs et leurs
 * places, les actualités (#actualites), puis l'économie (#economie) : calendrier et indicateurs
 * macroéconomiques des zones de leurs devises. La page d'accueil mène à ces ancres.
 */
export function MarketsPage() {
  useScrollToHash();
  const catalogue = useInstrumentCatalogue();
  const markets = useMarketStatuses();
  const { status } = useMarketFeedStatus();
  const marketsByCode = new Map(markets.markets.map((market) => [market.code, market]));

  // Rien ne change de taille à l'arrivée des données (NFR-01) : la description ne dépend d'aucun
  // nombre (ils sont dans la liste et ses filtres), la ligne du mode garde sa hauteur, le
  // catalogue s'affiche sans attendre les places (leurs noms et états arrivent dans les lignes)
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Marchés"
        description="Actions, obligations, matières premières et devises, chacune sur sa place de cotation, avec son fuseau horaire, ses heures de séance et ses jours fériés ; les indices servent de points de comparaison et ne se négocient pas. Ouvrez un instrument pour voir sa fiche ; Ctrl+K le retrouve depuis n'importe quel écran."
      />
      <p className="flex min-h-7 items-center gap-2 text-sm text-text-muted">
        Prix en direct {status !== null && <DataModeBadge status={status} />}
        <InfoBubble code="data-mode" label="Mode des données" />
      </p>
      {markets.error !== null && (
        <ErrorState
          message={toProblem(markets.error).detail}
          correlationId={toProblem(markets.error).correlationId}
          onRetry={markets.retry}
        />
      )}
      <MarketsCatalogue marketsByCode={marketsByCode} feedStatus={status} />
      <div id="actualites" className="scroll-mt-4">
        <NewsCard
          title="Actualités financières"
          description="Titres de 12 éditeurs en français et en anglais : banques centrales, BBC, Financial Times, BRI, AllAfrica, African Manager, et Yahoo Finance pour chaque instrument."
          filterInstruments={catalogue.instruments}
        />
      </div>
      <div id="economie" className="flex scroll-mt-4 flex-col gap-6">
        <EconomicCalendarCard />
        <MacroIndicatorsCard />
      </div>
    </div>
  );
}
