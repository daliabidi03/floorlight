import { ChartCandlestick, ChevronRight, Eye, Globe2, Newspaper } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { DeferredSection } from "@/features/dashboard/components/DeferredSection";
import { LatestHeadlines } from "@/features/dashboard/components/LatestHeadlines";
import { MarketSentimentCard } from "@/features/predictions/components/MarketSentimentCard";
import { RisingThemesCard } from "@/features/predictions/components/RisingThemesCard";
import { toProblem } from "@/shared/lib/api/problem";
import { QuietCardsContext, useSurfaceClasses } from "@/shared/lib/surface";
import { Button } from "@/shared/ui/Button";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Tabs } from "@/shared/ui/Tabs";
import { WorkspaceHeader } from "@/shared/ui/WorkspaceHeader";
import { classNames } from "@/shared/lib/class-names";

import { useDayMovers } from "../hooks/useDayMovers";
import { useInstrumentCatalogue } from "../hooks/useInstrumentCatalogue";
import { useMarketFeedStatus } from "../hooks/useMarketFeedStatus";
import { useMarketStatuses } from "../hooks/useMarketStatuses";
import { useWatchlist } from "../hooks/useWatchlist";
import { catalogueQueryOf, searchParamsOf } from "../utils/catalogue-query";
import { focusChoicesOf } from "../utils/focus-choices";
import { DataModeBadge } from "./DataModeBadge";
import { EconomicCalendarCard } from "./EconomicCalendarCard";
import { LastUpdateNote } from "./LastUpdateNote";
import { MacroIndicatorsCard } from "./MacroIndicatorsCard";
import { MarketFocusChart } from "./MarketFocusChart";
import { MarketIntelligence } from "./MarketIntelligence";
import { MarketsCatalogue } from "./MarketsCatalogue";
import { MarketsOverview } from "./MarketsOverview";
import { NewsCard } from "./NewsCard";

const AI_PERMISSION = "ai:use";
const INSTRUMENTS = "instruments";
const NEWS = "actualites";
const ECONOMY = "economie";
type MarketsView = typeof INSTRUMENTS | typeof NEWS | typeof ECONOMY;
/** Les derniers titres de la colonne « Dernières actualités » (rangée d'analyse). */
const HEADLINES_SHOWN = 3;
/** La recherche du catalogue, que « Suivre un instrument » met sous le curseur. */
const CATALOGUE_SEARCH = "[data-catalogue-search]";

const NEWS_DESCRIPTION =
  "Titres de 12 éditeurs en français et en anglais : banques centrales, BBC, Financial Times, BRI, AllAfrica, African Manager, et Yahoo Finance pour chaque instrument.";

/** La rubrique vient de l'ancre de l'adresse : la page d'accueil mène à #actualites et #economie. */
function viewOfHash(hash: string): MarketsView {
  const name = hash.slice(1);
  return name === NEWS || name === ECONOMY ? name : INSTRUMENTS;
}

/**
 * Marchés (UI-06, OBJ-02, OBJ-03, TRD-01), refondue en terminal de consultation (EXT-226) : l'en-tête
 * et l'état des sources ; quatre chiffres de vue d'ensemble ; le catalogue (8 colonnes sur 12, en
 * trois onglets : instruments, actualités, économie) à côté de la veille des marchés (4 sur 12) ;
 * sous la ligne de flottaison, l'évolution d'un cours (7) et les actualités et l'agenda (5). La
 * liste défile dans son cadre : ce qui la suit reste à portée.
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
  const gainers = useDayMovers("UP");
  const losers = useDayMovers("DOWN");
  const watchlist = useWatchlist();
  const surface = useSurfaceClasses();
  const marketsByCode = new Map(markets.markets.map((market) => [market.code, market]));
  const query = catalogueQueryOf(new URLSearchParams(search));
  const isShowingSimulated = query.priceNature === "SIMULATED";
  const showSimulated = () => {
    const next = searchParamsOf({ ...query, priceNature: "SIMULATED" });
    void navigate({ search: next.toString(), hash: "" }, { replace: true });
  };
  const findInstrument = () => {
    void navigate({ search, hash: "" }, { replace: true });
    document.querySelector<HTMLInputElement>(CATALOGUE_SEARCH)?.focus();
  };
  const watchedSymbols = (watchlist.watchlist?.items ?? []).map((item) => item.symbol);
  return (
    <div className="flex flex-col gap-6">
      <WorkspaceHeader
        trail={[{ label: "Salle de marché" }, { label: "Marchés" }]}
        icon={<ChartCandlestick size={30} />}
        title="Les marchés"
        badges={
          <>
            {status !== null && <DataModeBadge status={status} />}
            <LastUpdateNote status={status} />
          </>
        }
        actions={
          <>
            {!isShowingSimulated && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Eye size={16} aria-hidden="true" />}
                onClick={showSimulated}
                // Trois mots à l'écran (règle n° 1, EXT-87) ; la phrase entière pour un lecteur d'écran
                aria-label="Voir les instruments simulés"
              >
                Instruments simulés
              </Button>
            )}
            <ButtonLink
              to="/markets/places"
              variant="secondary"
              size="sm"
              icon={<Globe2 size={16} aria-hidden="true" />}
            >
              Toutes les places du monde
            </ButtonLink>
          </>
        }
      />
      {markets.error !== null && (
        <ErrorState
          message={toProblem(markets.error).detail}
          correlationId={toProblem(markets.error).correlationId}
          onRetry={markets.retry}
        />
      )}
      <MarketsOverview
        instruments={catalogue.instruments}
        isCatalogueLoading={catalogue.isLoading}
        markets={markets.markets}
        isMarketsLoading={markets.isLoading}
        realShare={gainers.realShare}
      />
      <div className="grid gap-6 xl:grid-cols-12">
        <section
          aria-label="Exploration des marchés"
          className={classNames("min-w-0 rounded-card p-4 sm:p-6 xl:col-span-8", surface)}
        >
          <Tabs
            label="Rubriques des marchés"
            value={view}
            onValueChange={(next) => {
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
                      <div className="grid gap-6 2xl:grid-cols-2">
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
        </section>
        <div className="min-w-0 xl:col-span-4">
          <MarketIntelligence gainers={gainers} losers={losers} onFindInstrument={findInstrument} />
        </div>
      </div>
      <DeferredSection>
        {/* Les phrases d'explication des cartes passent derrière ⓘ (EXT-226 : moins de prose) */}
        <QuietCardsContext value={true}>
          <div className="grid gap-6 xl:grid-cols-12">
            <div className="min-w-0 xl:col-span-7">
              <MarketFocusChart choices={focusChoicesOf(catalogue.instruments, watchedSymbols)} />
            </div>
            <div className="grid min-w-0 gap-6 xl:col-span-5">
              <Card title="Dernières actualités" icon={<Newspaper size={18} />}>
                <div className="flex flex-col gap-3">
                  <LatestHeadlines count={HEADLINES_SHOWN} isCacheFirst />
                  <Link
                    to="#actualites"
                    className="inline-flex w-fit items-center gap-1 text-sm font-medium text-accent-text underline-offset-4 hover:underline"
                  >
                    Toutes les actualités
                    <ChevronRight aria-hidden="true" className="size-4" />
                  </Link>
                </div>
              </Card>
              <EconomicCalendarCard title="Agenda économique" isCompact />
            </div>
          </div>
        </QuietCardsContext>
      </DeferredSection>
    </div>
  );
}
