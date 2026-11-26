import { ArrowUpRight } from "lucide-react";
import { Link, useParams } from "react-router";

import { BackLink } from "@/shared/ui/BackLink";
import { formatTimeZoneName } from "@/shared/i18n/format";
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
import { PageHeader } from "@/shared/ui/PageHeader";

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
      <BackLink to="/markets/places" label="Toutes les places" />
      {/* L'en-tête reste là pendant le chargement et en cas d'erreur : la page a toujours son titre */}
      <PageHeader
        title={place?.name ?? mic}
        isEntityTitle
        badges={
          place === null ? undefined : (
            <>
              <span className="font-numeric text-sm text-text-muted">{place.mic}</span>
              <PlaceStateMark state={place.sessionState} />
            </>
          )
        }
        description={
          place === null ? undefined : (
            <>
              {place.city}, {countryName(place.countryCode)}, fuseau{" "}
              {formatTimeZoneName(place.timezone)}.
              {place.isWfeMember && " Membre de la World Federation of Exchanges."}
            </>
          )
        }
      />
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
