import { ArrowRight } from "lucide-react";
import { Link } from "react-router";

import { formatClock } from "@/shared/i18n/format";
import type { PublicPlaceResponse } from "@/shared/lib/api/generated/market-engine";

import type { LiveQuote } from "../api/quote-store";
import type { PlaceHub } from "../utils/planet";
import { nextChangeText } from "../utils/place-text";
import { PriceChange } from "./PriceChange";
import { SessionStateBadge } from "./SessionStateBadge";

interface PlaceDetailsProps {
  hub: PlaceHub;
  now: Date;
  userTimezone: string;
  quotes: Record<string, LiveQuote>;
  canReadMarkets: boolean;
}

/** Variation du jour de l'instrument repère : réservée aux utilisateurs connectés, jamais inventée. */
function ReferenceVariation({
  place,
  quotes,
  canReadMarkets,
}: {
  place: PublicPlaceResponse;
  quotes: Record<string, LiveQuote>;
  canReadMarkets: boolean;
}) {
  if (place.referenceSymbol === null || place.referenceName === null) {
    return null;
  }
  if (!canReadMarkets) {
    return (
      <span className="text-text-muted">{place.referenceName} : variation pour les connectés</span>
    );
  }
  const live = quotes[place.referenceSymbol];
  return (
    <span className="inline-flex items-center gap-1">
      {place.referenceName} :
      {live === undefined ? (
        <span className="text-text-muted">en attente de sa cotation</span>
      ) : (
        <PriceChange quote={live.quote} />
      )}
    </span>
  );
}

/**
 * Détail de la ville désignée sur la carte (EXT-11) : chaque place, son heure locale, son état, son
 * prochain changement dans l'heure de l'utilisateur, la variation du jour de son instrument repère
 * et le lien vers ses instruments.
 */
export function PlaceDetails({
  hub,
  now,
  userTimezone,
  quotes,
  canReadMarkets,
}: PlaceDetailsProps) {
  return (
    <div aria-live="polite" className="flex flex-col gap-3">
      <p className="font-display text-lg text-text">{hub.city}</p>
      <ul className="flex flex-col gap-3">
        {hub.places.map((place) => (
          <li
            key={place.code}
            className="flex flex-col gap-1 border-l-2 border-border pl-3 text-sm"
          >
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-text">{place.name}</span>
              <SessionStateBadge state={place.sessionState} />
            </span>
            <span className="text-text-muted">
              <span className="font-numeric text-text">{formatClock(now, place.timezone)}</span>{" "}
              heure locale · {nextChangeText(place, userTimezone)} (votre heure)
            </span>
            <ReferenceVariation place={place} quotes={quotes} canReadMarkets={canReadMarkets} />
            {canReadMarkets ? (
              <Link
                to={`/markets?place=${place.code}`}
                className="inline-flex w-fit items-center gap-1 font-medium text-accent-text underline-offset-4 hover:underline"
              >
                Voir ses instruments
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            ) : (
              <Link
                to="/login"
                className="w-fit font-medium text-accent-text underline-offset-4 hover:underline"
              >
                Se connecter pour voir ses instruments
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
