import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Link, useParams } from "react-router";

import { toProblem } from "@/shared/lib/api/problem";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useRegisteredPlace } from "../hooks/usePlaceRegistry";
import { componentsText, countryName, indexQuoteText } from "../utils/place-registry";
import { PlaceStateMark } from "./PlaceStateMark";
import { TradingHoursCard } from "./TradingHoursCard";

/**
 * La fiche d'une place (EXT-24, EXT-25) : qui elle est, ses horaires et jours fermés s'ils sont
 * connus, son indice principal et ce que Floorlight sait de ses composants, son site officiel.
 */
export function PlaceDetailPage() {
  const { mic = "" } = useParams();
  const { detail, isLoading, error, retry } = useRegisteredPlace(mic);
  const problem = error === null ? null : toProblem(error);
  const place = detail?.place ?? null;
  return (
    <div className="flex flex-col gap-6">
      <Link
        to="/markets/places"
        className="inline-flex w-fit items-center gap-1 text-sm text-text-muted hover:text-text"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Toutes les places
      </Link>
      {isLoading && <Skeleton className="h-96 w-full" />}
      {problem?.status === 404 && (
        <EmptyState
          title="Place introuvable"
          description={`${problem.detail} Choisissez-en une dans la liste des places.`}
          action={
            <Link to="/markets/places" className="font-medium text-accent-text underline">
              Voir les places
            </Link>
          }
        />
      )}
      {problem !== null && problem.status !== 404 && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {place !== null && (
        <>
          <header className="flex flex-col gap-2">
            <h1 className="flex flex-wrap items-baseline gap-3 text-2xl">
              <span>{place.name}</span>
              <span className="font-numeric text-base text-text-muted">{place.mic}</span>
            </h1>
            <p className="text-text-muted">
              {place.city}, {countryName(place.countryCode)}, fuseau {place.timezone}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <PlaceStateMark state={place.sessionState} />
              {place.isWfeMember && (
                <span className="text-sm text-text-muted">
                  Membre de la World Federation of Exchanges
                </span>
              )}
            </div>
          </header>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card title="Indice principal et composants">
              <div className="flex flex-col gap-3">
                {place.indexName === null ? (
                  <p className="text-text-muted">Aucun indice principal retenu.</p>
                ) : place.indexSymbol === null ? (
                  <p className="text-lg">{place.indexName}</p>
                ) : (
                  <Link
                    to={`/markets/${place.indexSymbol}`}
                    className="w-fit text-lg text-accent-text underline underline-offset-4"
                  >
                    {place.indexName}
                  </Link>
                )}
                {indexQuoteText(place) !== null && (
                  <p className="text-sm text-text-muted">{indexQuoteText(place)}</p>
                )}
                <p className="text-sm text-text-muted">{componentsText(place)}</p>
                {place.marketCode !== null && (
                  <div>
                    <ButtonLink to={`/markets?place=${place.marketCode}`} variant="secondary">
                      Voir ses instruments
                    </ButtonLink>
                  </div>
                )}
              </div>
            </Card>
            <Card title="Site officiel" description={place.isoName}>
              {place.website === null ? (
                <p className="text-text-muted">La liste ISO 10383 ne donne pas de site.</p>
              ) : (
                <a
                  href={place.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-accent-text underline underline-offset-4"
                >
                  Ouvrir le site officiel
                  <ArrowUpRight size={16} aria-hidden="true" />
                  <span className="sr-only"> (nouvel onglet)</span>
                </a>
              )}
            </Card>
          </div>
          {detail?.market !== null && detail?.market !== undefined ? (
            <TradingHoursCard market={detail.market} />
          ) : (
            <Card title="Horaires de séance">
              <p className="text-text-muted">
                Horaires et jours fériés non couverts par notre source : consultez le site officiel.
                Floorlight ne devine pas l'état de cette place.
              </p>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
