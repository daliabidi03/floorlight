import { Link } from "react-router";

import type { MarketResponse } from "@/shared/lib/api/generated/market-engine";
import { formatDateTime } from "@/shared/i18n/format";

import { SESSION_STATE_LABELS } from "../utils/labels";
import { SessionStateBadge } from "./SessionStateBadge";

/** Les places en séance d'abord, puis en pré-ouverture, puis fermées ; par nom dans chaque état. */
const STATE_ORDER = { OPEN: 0, PRE_OPEN: 1, CLOSED: 2 } as const;

function byState(left: MarketResponse, right: MarketResponse): number {
  return (
    STATE_ORDER[left.sessionState] - STATE_ORDER[right.sessionState] ||
    left.name.localeCompare(right.name, "fr")
  );
}

/**
 * Le détail des places de cotation (docs/02 §4, EXT-132) : chacune avec son état et son prochain
 * changement, dans le fuseau de l'utilisateur. Les places en séance en tête.
 */
export function MarketsStatusPanel({
  markets,
  hasError,
  timezone,
  onNavigate,
}: {
  markets: MarketResponse[];
  hasError: boolean;
  timezone: string;
  onNavigate: () => void;
}) {
  return (
    <section aria-labelledby="session-places" className="flex flex-col gap-3">
      {/* Le nombre de places en séance est dans la pastille et dans « Séance » : pas répété ici */}
      {/* Des marchés, pas seulement des places boursières : changes, emprunts d'État et
          contrats à terme y sont (ADR-108 D1) */}
      <h3 id="session-places" className="font-medium">
        Marchés et leur séance
      </h3>
      {hasError && (
        <p className="text-text-muted">L'état des marchés est indisponible pour le moment.</p>
      )}
      <ul className="flex flex-col gap-3">
        {[...markets].sort(byState).map((market) => (
          <li key={market.code} className="flex flex-col gap-1">
            <span className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate">{market.name}</span>
              <SessionStateBadge state={market.sessionState} />
            </span>
            <span className="text-xs text-text-muted">
              {SESSION_STATE_LABELS[market.nextSessionState]} le{" "}
              {formatDateTime(market.nextChangeAt, timezone)}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-text-muted">Heures affichées dans votre fuseau : {timezone}.</p>
      <Link
        to="/markets/places"
        onClick={onNavigate}
        className="text-sm text-accent-text underline underline-offset-4"
      >
        Toutes les places du monde
      </Link>
    </section>
  );
}
