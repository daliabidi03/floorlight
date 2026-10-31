import { Lock } from "lucide-react";
import { Link } from "react-router";

import type { OverviewItemResponse } from "@/shared/lib/api/generated/market-engine";

import { restrictedReason } from "../utils/overview";

/**
 * À la place des chiffres d'un cours réservé aux inscrits (ADR-015 D2, ADR-022 D1) : un cadenas,
 * la raison, et l'inscription. Jamais un chiffre inventé ou simulé à sa place.
 */
export function RestrictedValue({
  item,
  isCompact = false,
}: {
  item: OverviewItemResponse;
  isCompact?: boolean;
}) {
  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs text-text-muted"
      title={restrictedReason(item)}
    >
      <Lock aria-hidden="true" className="size-3.5 shrink-0" />
      {isCompact ? (
        <span>
          Réservé aux inscrits<span className="sr-only"> : {restrictedReason(item)}</span>
        </span>
      ) : (
        <span>
          {restrictedReason(item)}{" "}
          <Link to="/register" className="text-accent-text underline underline-offset-2">
            S'inscrire
          </Link>
        </span>
      )}
    </span>
  );
}
