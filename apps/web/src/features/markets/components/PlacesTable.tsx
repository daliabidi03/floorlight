import { formatClock } from "@/shared/i18n/format";
import type { PublicPlaceResponse } from "@/shared/lib/api/generated/market-engine";

import type { LiveQuote } from "../api/quote-store";
import { nextChangeText } from "../utils/place-text";
import { PriceChange } from "./PriceChange";
import { SessionStateBadge } from "./SessionStateBadge";

interface PlacesTableProps {
  places: PublicPlaceResponse[];
  now: Date;
  userTimezone: string;
  quotes: Record<string, LiveQuote>;
  canReadMarkets: boolean;
}

/**
 * La carte en tableau (EXT-11) : la même information, lisible sans le dessin (lecteurs d'écran,
 * impression). Une ligne par place, marchés de gré à gré compris.
 */
export function PlacesTable({
  places,
  now,
  userTimezone,
  quotes,
  canReadMarkets,
}: PlacesTableProps) {
  return (
    <div className="relative overflow-x-auto rounded-card border border-border">
      <table className="w-full text-sm">
        <caption className="sr-only">Places de cotation, leur état et leur heure locale</caption>
        <thead className="bg-surface-2 text-left text-text-muted">
          <tr>
            <th scope="col" className="p-2 font-medium">
              Place
            </th>
            <th scope="col" className="p-2 font-medium">
              Ville
            </th>
            <th scope="col" className="p-2 text-right font-medium">
              Heure locale
            </th>
            <th scope="col" className="p-2 font-medium">
              État
            </th>
            <th scope="col" className="p-2 font-medium">
              Prochain changement (votre heure)
            </th>
            <th scope="col" className="p-2 font-medium">
              Repère et variation du jour
            </th>
          </tr>
        </thead>
        <tbody>
          {places.map((place) => {
            const live = place.referenceSymbol === null ? undefined : quotes[place.referenceSymbol];
            return (
              <tr key={place.code} className="border-t border-border">
                <th scope="row" className="p-2 text-left font-normal">
                  {place.name}
                </th>
                <td className="p-2">{place.city ?? "de gré à gré"}</td>
                <td className="p-2 text-right font-numeric">{formatClock(now, place.timezone)}</td>
                <td className="p-2">
                  <SessionStateBadge state={place.sessionState} />
                </td>
                <td className="p-2">{nextChangeText(place, userTimezone)}</td>
                <td className="p-2">
                  <span className="inline-flex flex-wrap items-center gap-1">
                    {place.referenceName ?? "—"}
                    {canReadMarkets && live !== undefined && <PriceChange quote={live.quote} />}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
