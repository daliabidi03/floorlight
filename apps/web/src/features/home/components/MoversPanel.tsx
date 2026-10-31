import { ChevronRight, Lock } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import type {
  AssetClass,
  MoversResponse,
  OverviewItemResponse,
  OverviewPeriod,
} from "@/shared/lib/api/generated/market-engine";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { ErrorState } from "@/shared/ui/ErrorState";
import { HorizontalScroller } from "@/shared/ui/HorizontalScroller";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useMarketMovers } from "../hooks/useMarketOverview";
import { moversTakeaway, periodPhrase } from "../utils/overview";
import { MoverCard } from "./MoverCard";
import { PeriodPicker } from "./PeriodPicker";

type RankingKey = "gainers" | "losers" | "mostActive" | "mostVolatile";

const RANKINGS: {
  key: RankingKey;
  ranking: "GAINERS" | "LOSERS" | "MOST_ACTIVE" | "MOST_VOLATILE";
  title: string;
  empty: string;
}[] = [
  { key: "gainers", ranking: "GAINERS", title: "Plus fortes hausses", empty: "Aucune hausse" },
  { key: "losers", ranking: "LOSERS", title: "Plus fortes baisses", empty: "Aucune baisse" },
  {
    key: "mostActive",
    ranking: "MOST_ACTIVE",
    title: "Plus actifs",
    empty: "Aucun volume publié pour ces instruments, ou aucune habitude à comparer",
  },
  {
    key: "mostVolatile",
    ranking: "MOST_VOLATILE",
    title: "Plus volatils",
    empty: "Aucune volatilité mesurée",
  },
];

/**
 * Un marché de la page d'accueil (refonte 2) : ses plus fortes hausses et baisses, ses plus actifs
 * et ses plus volatils, en cartes qui défilent, sur la période choisie ; lien « Voir tout ».
 */
export function MoversPanel({
  name,
  selection,
  allTo,
}: {
  name: string;
  selection: { assetClass?: AssetClass; marketCode?: string };
  allTo: string;
}) {
  const [period, setPeriod] = useState<OverviewPeriod>("ONE_DAY");
  const { movers, isSignedIn, isLoading, error, retry } = useMarketMovers(period, selection);
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodPicker label={`Période : ${name}`} value={period} onChange={setPeriod} />
        <Link
          to={allTo}
          className="inline-flex min-h-10 items-center gap-1 text-sm text-accent-text hover:underline"
        >
          Voir tout : {name}
          <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
      {error !== null && movers === null ? (
        <ErrorState
          message={`Les classements « ${name} » n'ont pas pu être lus.`}
          onRetry={retry}
        />
      ) : isLoading || movers === null ? (
        <div className="flex flex-col gap-6">
          {RANKINGS.map(({ key }) => (
            <Skeleton key={key} className="h-44 w-full" />
          ))}
        </div>
      ) : (
        <MoversRows movers={movers} name={name} isSignedIn={isSignedIn} period={period} />
      )}
    </div>
  );
}

function MoversRows({
  movers,
  name,
  isSignedIn,
  period,
}: {
  movers: MoversResponse;
  name: string;
  isSignedIn: boolean;
  period: OverviewPeriod;
}) {
  if (movers.measured === 0 && movers.restricted > 0) {
    return <RestrictedMarket name={name} restricted={movers.restricted} />;
  }
  return (
    <div className="flex flex-col gap-6">
      {RANKINGS.map(({ key, ranking, title, empty }) => {
        const items: OverviewItemResponse[] = movers[key];
        return (
          <section key={key} aria-label={`${title} : ${name}`} className="flex flex-col gap-2">
            <h3 className="text-base font-medium">{title}</h3>
            {items.length === 0 ? (
              <p className="text-sm text-text-muted">
                {empty} {periodPhrase(period)}.
              </p>
            ) : (
              <HorizontalScroller label={`${title} : ${name}`}>
                {items.map((item) => (
                  <MoverCard key={item.symbol} item={item} period={period} ranking={ranking} />
                ))}
              </HorizontalScroller>
            )}
          </section>
        );
      })}
      <TakeawayLine>{moversTakeaway(movers)}</TakeawayLine>
      {!isSignedIn && movers.restricted > 0 && (
        <p className="flex items-center gap-1.5 text-xs text-text-muted">
          <Lock aria-hidden="true" className="size-3.5" />
          {String(movers.restricted)} autres instruments de ce marché viennent de fournisseurs
          réservés aux inscrits ; ils ne sont pas classés ici.
        </p>
      )}
    </div>
  );
}

function RestrictedMarket({ name, restricted }: { name: string; restricted: number }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-card border border-dashed border-border p-6">
      <p className="flex items-center gap-2 font-medium">
        <Lock aria-hidden="true" className="size-4" />
        {name} : cours réservés aux inscrits
      </p>
      <p className="max-w-2xl text-sm text-text-muted">
        Les {String(restricted)} instruments de ce marché sont cotés par des fournisseurs (Yahoo
        Finance, Banque centrale de Tunisie) dont les conditions ne permettent d'afficher les cours
        qu'aux utilisateurs inscrits de la plateforme. L'inscription est gratuite.
      </p>
      <ButtonLink to="/register">Créer un compte gratuit</ButtonLink>
    </div>
  );
}
