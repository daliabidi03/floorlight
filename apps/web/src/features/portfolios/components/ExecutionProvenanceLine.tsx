import { TriangleAlert } from "lucide-react";
import { Link } from "react-router";

import {
  modesLabel,
  PRICE_SOURCE_RECORDED_SINCE,
} from "@/features/transactions/utils/price-provenance";
import { formatPlainNumber } from "@/shared/i18n/format";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";

/**
 * Les modes des prix auxquels le portefeuille a été exécuté (ADR-107 D3, AUD-01) : « provenance
 * mixte » s'il mêle par exemple Réel différé et Rejeu historique, et les exécutions dont la source
 * n'a pas été enregistrée. Rien pour un portefeuille sans exécution.
 */
export function ExecutionProvenanceLine({ portfolio }: { portfolio: PortfolioResponse }) {
  const { modes, unrecordedCount, isMixed } = portfolio.executionProvenance;
  if (modes.length === 0 && unrecordedCount === 0) {
    return null;
  }
  const historyLink = (
    <Link
      to={`/transactions?portfolio=${portfolio.id}`}
      className="font-medium text-accent-text underline"
    >
      Voir l'historique
    </Link>
  );
  const unrecorded =
    unrecordedCount === 0
      ? ""
      : ` ${formatPlainNumber(unrecordedCount, 0)} ${unrecordedCount === 1 ? "exécution n'a" : "exécutions n'ont"} pas de source enregistrée (avant le ${PRICE_SOURCE_RECORDED_SINCE}).`;
  if (isMixed) {
    return (
      <p className="inline-flex flex-wrap items-center gap-1 text-sm text-warning-text">
        <TriangleAlert size={16} aria-hidden="true" />
        Provenance mixte : des exécutions en {modesLabel(modes)}.{unrecorded} {historyLink}
      </p>
    );
  }
  return (
    <p className="text-sm text-text-muted">
      {modes.length === 0
        ? `Source des prix exécutés : non enregistrée (avant le ${PRICE_SOURCE_RECORDED_SINCE}).`
        : `Prix exécutés : ${modesLabel(modes)}.${unrecorded}`}{" "}
      {historyLink}
    </p>
  );
}
