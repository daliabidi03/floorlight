import { Clock } from "lucide-react";

import { formatDateTime, formatRelativeTime } from "@/shared/i18n/format";
import type { MarketStatusResponse } from "@/shared/lib/api/generated/market-engine";
import { useNow } from "@/shared/lib/use-now";

import { lastUpdateOf } from "../utils/real-delayed";

/** « il y a 2 minutes » se relit toutes les 30 secondes, même sans nouveau relevé. */
const RELATIVE_REFRESH_MS = 30_000;

/**
 * « Dernière mise à jour il y a 2 minutes » (EXT-68) : l'heure exacte au survol et pour les
 * lecteurs d'écran ; rien tant que le fil n'a donné aucune heure.
 */
export function LastUpdateNote({ status }: { status: MarketStatusResponse | null | undefined }) {
  const update = lastUpdateOf(status);
  const now = useNow(RELATIVE_REFRESH_MS);
  if (update === null) {
    return null;
  }
  // Au-delà d'une semaine, la date remplace « il y a » : « le 27/10/2026 »
  const relative = formatRelativeTime(update.at, now);
  const when = /^\d/.test(relative) ? `le ${relative}` : relative;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-text-muted">
      <Clock aria-hidden="true" className="size-3.5" />
      {update.label}{" "}
      <time dateTime={update.at} title={formatDateTime(update.at)}>
        {when}
      </time>
    </span>
  );
}
