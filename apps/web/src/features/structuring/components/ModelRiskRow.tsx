import { formatNumber, formatRate } from "@/shared/i18n/format";
import type { ModelPortfolioResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { DataBadge } from "@/shared/ui/DataBadge";

import { useModelRisk } from "../hooks/useModelPortfolios";

const EMPTY = "—";

function rate(value: number | null | undefined): string {
  return value === null || value === undefined ? EMPTY : formatRate(value, 1);
}

/**
 * Une ligne de la comparaison : le modèle et ses chiffres de risque, mesurés par market-engine
 * sur 100 000 de sa devise. Chaque ligne charge son propre rapport.
 */
export function ModelRiskRow({
  model,
  isChosen,
  onChoose,
}: {
  model: ModelPortfolioResponse;
  isChosen: boolean;
  onChoose: () => void;
}) {
  const { risk, problem } = useModelRisk(model.id);
  const cells =
    problem !== null
      ? null
      : risk === null
        ? "loading"
        : [
            rate(risk.annualizedVolatility),
            rate(risk.historicalVarRatio),
            rate(risk.maxDrawdown),
            risk.effectivePositions === null ? EMPTY : formatNumber(risk.effectivePositions, 1),
            risk.diversificationRatio === null ? EMPTY : formatNumber(risk.diversificationRatio, 2),
          ];
  return (
    <tr className={classNames("border-t border-border", isChosen && "bg-surface-2")}>
      <th scope="row" className="py-2 pr-4 text-left font-normal">
        <button
          type="button"
          aria-pressed={isChosen}
          onClick={onChoose}
          className="text-left font-medium text-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {model.name}
        </button>
        <span className="block text-xs text-text-muted">
          {model.isPublished ? "Publié" : "Brouillon"}
          {model.isMine ? " · le mien" : ""} · {model.referenceCurrency}
        </span>
      </th>
      {cells === "loading" &&
        Array.from({ length: 5 }, (_, index) => (
          <td key={index} className="py-2 pr-4 text-right text-text-muted">
            …
          </td>
        ))}
      {cells === null && (
        <td colSpan={5} className="py-2 pr-4 text-right text-sm text-text-muted">
          Mesure indisponible
        </td>
      )}
      {Array.isArray(cells) &&
        cells.map((cell, index) => (
          <td key={index} className="py-2 pr-4 text-right font-numeric whitespace-nowrap text-text">
            {cell}
          </td>
        ))}
      <td className="py-2 text-right">
        {risk?.hasSyntheticHistory === true && <DataBadge kind="synthetic" />}
      </td>
    </tr>
  );
}
