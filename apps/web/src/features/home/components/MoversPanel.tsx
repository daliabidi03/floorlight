import { ChevronRight, Lock } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import type {
  AssetClass,
  MoversResponse,
  OverviewItemResponse,
  OverviewPeriod,
} from "@/shared/lib/api/generated/market-engine";
import { methodHref, methodSourceName } from "@/features/sources/utils/methods";
import { formatPlainNumber } from "@/shared/i18n/format";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { SourceLink } from "@/shared/ui/SourceLink";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useMarketMovers } from "../hooks/useMarketOverview";
import { moversTakeaway, periodPhrase, sharedDataKinds } from "../utils/overview";
import { MoverRow } from "./MoverRow";
import { PeriodPicker } from "./PeriodPicker";

type RankingKey = "gainers" | "losers";

/** Sur l'accueil, les deux classements qui se lisent d'un coup d'œil, côte à côte. */
const RANKINGS: { key: RankingKey; title: string; empty: string }[] = [
  { key: "gainers", title: "Plus fortes hausses", empty: "Aucune hausse" },
  { key: "losers", title: "Plus fortes baisses", empty: "Aucune baisse" },
];
const SHOWN_PER_RANKING = 5;

/**
 * Un marché de la page d'accueil (passe de design 3) : ses cinq plus fortes hausses et ses cinq plus
 * fortes baisses, côte à côte, sur la période choisie ; lien « Voir tout ». Les plus actifs et les
 * plus volatils restent dans l'écran Marchés.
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
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {RANKINGS.map(({ key }) => (
            <Skeleton key={key} className="h-72 w-full" />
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
  const shownItems = RANKINGS.flatMap(({ key }) => movers[key].slice(0, SHOWN_PER_RANKING));
  const sharedKinds = sharedDataKinds(shownItems);
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-x-10 gap-y-6 md:grid-cols-2">
        {RANKINGS.map(({ key, title, empty }) => {
          const items: OverviewItemResponse[] = movers[key].slice(0, SHOWN_PER_RANKING);
          return (
            <section key={key} aria-label={`${title} : ${name}`} className="flex flex-col gap-2">
              <h3 className="text-base font-medium">{title}</h3>
              {items.length === 0 ? (
                <p className="text-sm text-text-muted">
                  {empty} {periodPhrase(period)}.
                </p>
              ) : (
                <ol className="flex flex-col divide-y divide-border">
                  {items.map((item, index) => (
                    <MoverRow
                      key={item.symbol}
                      item={item}
                      rank={index + 1}
                      hasOwnBadge={sharedKinds === null}
                    />
                  ))}
                </ol>
              )}
            </section>
          );
        })}
      </div>
      <TakeawayLine>{moversTakeaway(movers)}</TakeawayLine>
      {/* Un paragraphe ordinaire, cadenas en ligne : la phrase passe à la ligne comme du texte */}
      <p className="text-xs text-text-muted">
        {sharedKinds !== null && (
          // La nature de tous les cours classés, dite une fois pour les deux listes
          <span className="mr-2 inline-flex gap-1 align-middle">
            {sharedKinds.map((kind) => (
              <DataBadge key={kind} kind={kind} />
            ))}
          </span>
        )}
        {!isSignedIn && movers.restricted > 0 && (
          <>
            <Lock aria-hidden="true" className="mr-1.5 inline size-3.5 align-[-2px]" />
            {formatPlainNumber(movers.restricted)} autres instruments de ce marché sont réservés aux
            inscrits et ne sont pas classés ici.{" "}
            <Link to="/sources#cours-reserves" className="underline underline-offset-4">
              Pourquoi ?
            </Link>{" "}
          </>
        )}
        <SourceLink href={methodHref("rankings")} sourceName={methodSourceName("rankings")} />
      </p>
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
