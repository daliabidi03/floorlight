import { PriceAlertCard } from "@/features/notifications/components/PriceAlertCard";
import type { InstrumentDetail } from "@/shared/lib/api/generated/market-engine";
import { QuietCardsContext } from "@/shared/lib/surface";
import { SHORT_DESKTOP_QUERY, useMediaQuery } from "@/shared/lib/use-media-query";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";

import { DayStatsRow } from "./DayStatsRow";
import { InstrumentChartCard } from "./InstrumentChartCard";
import { InstrumentQuoteCard } from "./InstrumentQuoteCard";
import { InstrumentTermsCard } from "./InstrumentTermsCard";
import { OverviewPreviews } from "./OverviewPreviews";
import { ProvenanceBand } from "./ProvenanceBand";
import { TradingHoursCard } from "./TradingHoursCard";

/**
 * L'Aperçu de la fiche, « hybride, graphique équilibré » (EXT-230) : le graphique existant (8
 * colonnes sur 12, jamais plein écran), les chiffres de la séance et les informations clés ; à côté,
 * l'instantané du marché, les alertes de prix et les horaires. Plus bas, lus à
 * la demande : quatre aperçus d'onglets. La bande « Données et provenance » reste visible.
 */
export function InstrumentOverview({
  instrument,
  canUseAi,
}: {
  instrument: InstrumentDetail;
  canUseAi: boolean;
}) {
  const isShortDesktop = useMediaQuery(SHORT_DESKTOP_QUERY);
  const quote = (
    <InstrumentQuoteCard
      key="quote"
      instrument={instrument}
      hasDayFigures={false}
      hasPrice={false}
      isCompact={isShortDesktop}
    />
  );
  const alert = (
    <PriceAlertCard key="alert" symbol={instrument.symbol} currency={instrument.currency} />
  );
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start xl:[@media(max-height:740px)]:gap-4">
        <div className="flex min-w-0 flex-col gap-6 xl:col-span-8 xl:[@media(max-height:740px)]:col-span-9 xl:[@media(max-height:740px)]:gap-4">
          {/* Le graphique, objet principal de la fiche (EXT-243, partie C) */}
          <div className="min-w-0" data-primary>
            <InstrumentChartCard instrument={instrument} priceHeight={isShortDesktop ? 196 : 290} />
          </div>
          <DayStatsRow instrument={instrument} />
          {/* Les informations clés sous le graphique : à sa largeur, l'ISIN et le LEI tiennent sur
              leur ligne, et les deux colonnes finissent à la même hauteur */}
          {/* Les phrases d'explication des cartes passent derrière ⓘ ; le graphique garde la sienne,
              qui dit sa devise et son unité de temps */}
          <QuietCardsContext value={true}>
            <FoldedPanel title="Caractéristiques de l’instrument" mountsOnOpen>
              <InstrumentTermsCard instrument={instrument} hasReferencePrice={false} />
            </FoldedPanel>
          </QuietCardsContext>
        </div>
        <QuietCardsContext value={true}>
          <div className="grid min-w-0 gap-6 md:grid-cols-2 xl:col-span-4 xl:grid-cols-1 xl:[@media(max-height:740px)]:col-span-3 xl:[@media(max-height:740px)]:gap-4">
            {isShortDesktop ? [alert, quote] : [quote, alert]}
            <FoldedPanel title="Horaires de la place" mountsOnOpen>
              <TradingHoursCard market={instrument.market} />
            </FoldedPanel>
          </div>
        </QuietCardsContext>
      </div>
      <ProvenanceBand instrument={instrument} />
      <FoldedPanel title="Aperçus des analyses de l’instrument" mountsOnOpen>
        <OverviewPreviews instrument={instrument} canUseAi={canUseAi} />
      </FoldedPanel>
    </div>
  );
}
