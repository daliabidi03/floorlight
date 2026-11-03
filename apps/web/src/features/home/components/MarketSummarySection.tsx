import { useState } from "react";

import { methodHref, methodSourceName } from "@/features/sources/utils/methods";
import { formatDateTime } from "@/shared/i18n/format";
import type { OverviewPeriod } from "@/shared/lib/api/generated/market-engine";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SectionTitle } from "@/shared/ui/SectionTitle";
import { Skeleton } from "@/shared/ui/Skeleton";
import { SourceLink } from "@/shared/ui/SourceLink";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useMarketSummary } from "../hooks/useMarketOverview";
import { summaryTakeaway } from "../utils/overview";
import { IndexList } from "./IndexList";
import { IndicatorCards } from "./IndicatorCards";
import { PeriodPicker } from "./PeriodPicker";
import { SummaryChart } from "./SummaryChart";

/**
 * « Résumé des marchés » (refonte 2) : le grand graphique d'un indice choisi, la liste des indices
 * majeurs, puis la rangée du dinar, de l'euro, de l'or, du pétrole et des taux à 10 ans ; tout en
 * direct, sur la période choisie. Un visiteur voit les chiffres que les sources permettent de lui
 * montrer, et le nom des autres (ADR-022 D1).
 */
export function MarketSummarySection() {
  const [period, setPeriod] = useState<OverviewPeriod>("ONE_DAY");
  const [chosen, setChosen] = useState<string | null>(null);
  const { summary, isSignedIn, isLoading, error, retry } = useMarketSummary(period);
  const choosable =
    summary === null
      ? []
      : [...summary.indices, ...summary.indicators].filter(
          (item) => !item.isRestricted && item.lastValue !== null,
        );
  const selected = choosable.find((item) => item.symbol === chosen) ?? choosable[0] ?? null;
  // Un visiteur ne voit pas les cours des fournisseurs réservés : une seule liste de ce qu'il peut
  // voir, au lieu d'une ligne vide par indice et d'une rangée de cartes vides. La vue dépend de la
  // session, pas des données : une personne connectée garde toujours sa vue complète
  const isVisitorView = !isSignedIn;
  const reservedCount =
    summary === null || !isVisitorView
      ? 0
      : [...summary.indices, ...summary.indicators].filter((item) => item.isRestricted).length;

  return (
    <section aria-labelledby="resume-des-marches" className="flex flex-col gap-5">
      <SectionTitle
        id="resume-des-marches"
        title="Résumé des marchés"
        to="/markets?classe=INDEX"
        description="Les grands indices, le dinar, l'or, le pétrole et les taux à 10 ans, en direct."
        actions={<PeriodPicker label="Période du résumé" value={period} onChange={setPeriod} />}
      />
      {error !== null && summary === null ? (
        <ErrorState message="Le résumé des marchés n'a pas pu être lu." onRetry={retry} />
      ) : isLoading || summary === null ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Skeleton className="h-[420px] w-full" />
          <Skeleton className="h-[420px] w-full" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            {selected === null ? (
              <div className="flex min-h-[420px] items-center justify-center rounded-card border border-border bg-surface-1 p-6 text-sm text-text-muted">
                Aucun indice n'est encore mesuré sur cette période : les mesures sont relevées tous
                les quarts d'heure.
              </div>
            ) : (
              <SummaryChart item={selected} period={period} />
            )}
            <IndexList
              title={isVisitorView ? "À suivre" : "Indices majeurs"}
              items={isVisitorView ? choosable : summary.indices}
              reservedCount={reservedCount}
              selected={selected?.symbol ?? null}
              onSelect={setChosen}
            />
          </div>
          {!isVisitorView && (
            <IndicatorCards
              items={summary.indicators}
              selected={selected?.symbol ?? null}
              onSelect={setChosen}
            />
          )}
          <TakeawayLine>{summaryTakeaway(summary)}</TakeawayLine>
          {summary.measuredAt !== null && (
            <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-text-muted">
              Variations en direct ; cours de départ relevés le {formatDateTime(summary.measuredAt)}
              .
              <SourceLink
                href={methodHref("variations")}
                sourceName={methodSourceName("variations")}
              />
            </p>
          )}
        </>
      )}
    </section>
  );
}
