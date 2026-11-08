import { useLocation, useNavigate } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { MarketSentimentCard } from "@/features/predictions/components/MarketSentimentCard";
import { RisingThemesCard } from "@/features/predictions/components/RisingThemesCard";
import { toProblem } from "@/shared/lib/api/problem";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { PillTabs } from "@/shared/ui/PillTabs";

import { useInstrumentCatalogue } from "../hooks/useInstrumentCatalogue";
import { useMarketFeedStatus } from "../hooks/useMarketFeedStatus";
import { useMarketStatuses } from "../hooks/useMarketStatuses";
import { EconomicCalendarCard } from "./EconomicCalendarCard";
import { MacroIndicatorsCard } from "./MacroIndicatorsCard";
import { MarketsCatalogue } from "./MarketsCatalogue";
import { NewsCard } from "./NewsCard";

const AI_PERMISSION = "ai:use";
const INSTRUMENTS = "instruments";
const NEWS = "actualites";
const ECONOMY = "economie";
type MarketsView = typeof INSTRUMENTS | typeof NEWS | typeof ECONOMY;

const NEWS_DESCRIPTION =
  "Titres de 12 éditeurs en français et en anglais : banques centrales, BBC, Financial Times, BRI, AllAfrica, African Manager, et Yahoo Finance pour chaque instrument.";

/** La rubrique vient de l'ancre de l'adresse : la page d'accueil mène à #actualites et #economie. */
function viewOfHash(hash: string): MarketsView {
  const name = hash.slice(1);
  return name === NEWS || name === ECONOMY ? name : INSTRUMENTS;
}

/**
 * Marchés (UI-06, OBJ-02, OBJ-03, TRD-01), en trois onglets : les instruments des 4 classes d'actifs
 * et leurs places ; les actualités ; l'économie (calendrier et indicateurs macroéconomiques des zones
 * de leurs devises). La liste suit le défilement de la page et grandit à la demande : sous elle,
 * ces rubriques seraient hors d'atteinte.
 */
export function MarketsPage() {
  const { hash, search } = useLocation();
  const navigate = useNavigate();
  const view = viewOfHash(hash);
  const { hasPermission } = useCurrentUser();
  const canUseAi = hasPermission(AI_PERMISSION);
  const catalogue = useInstrumentCatalogue();
  const markets = useMarketStatuses();
  const { status } = useMarketFeedStatus();
  const marketsByCode = new Map(markets.markets.map((market) => [market.code, market]));

  // Rien ne change de taille à l'arrivée des données (NFR-01) : la description ne dépend d'aucun
  // nombre (ils sont dans la liste et ses filtres), le catalogue s'affiche sans attendre les
  // places (leurs noms et états arrivent dans les lignes)
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Marchés"
        description="Les quatre classes d'actifs, chacune sur sa place de cotation."
        actions={
          <ButtonLink to="/markets/places" variant="secondary">
            Toutes les places du monde
          </ButtonLink>
        }
      />
      {markets.error !== null && (
        <ErrorState
          message={toProblem(markets.error).detail}
          correlationId={toProblem(markets.error).correlationId}
          onRetry={markets.retry}
        />
      )}
      <PillTabs
        label="Rubriques des marchés"
        value={view}
        onChange={(next) => {
          void navigate({ search, hash: next === INSTRUMENTS ? "" : next }, { replace: true });
        }}
        items={[
          {
            value: INSTRUMENTS,
            label: "Instruments",
            content: <MarketsCatalogue marketsByCode={marketsByCode} feedStatus={status} />,
          },
          {
            value: NEWS,
            label: "Actualités",
            content: (
              <div className="flex flex-col gap-6">
                {canUseAi && (
                  <div className="grid gap-6 xl:grid-cols-2">
                    <MarketSentimentCard />
                    <RisingThemesCard />
                  </div>
                )}
                <NewsCard
                  title="Actualités financières"
                  description={NEWS_DESCRIPTION}
                  filterInstruments={catalogue.instruments}
                />
              </div>
            ),
          },
          {
            value: ECONOMY,
            label: "Économie",
            content: (
              <div className="flex flex-col gap-6">
                <EconomicCalendarCard />
                <MacroIndicatorsCard />
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
