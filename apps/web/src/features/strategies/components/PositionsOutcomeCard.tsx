import type { StrategyResultResponse } from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";
import { DonutChart, type DonutSlice } from "@/shared/ui/charts/DonutChart";
import { formatRate } from "@/shared/i18n/format";
import { TermLabel } from "@/shared/ui/TermLabel";

import { money } from "../utils/backtest-format";
import { NOT_COMPUTED, profitFactorText } from "../utils/backtest-performance";

const TITLE = "Gagnantes et perdantes";
const NO_VALUE = "—";

function amountOrNone(amount: string | null, currency: string): string {
  return amount === null ? NO_VALUE : money(amount, currency);
}

function share(part: number, whole: number): string {
  return whole === 0 ? NO_VALUE : formatRate(part / whole, 0);
}

/**
 * Les positions refermées de la stratégie détaillée (EXT-236 ; F-STR-13, calculée par le moteur,
 * EXT-237) : l'anneau des gagnantes et des perdantes, puis le facteur de profit, les moyennes et les
 * extrêmes. Une position encore ouverte à la fin n'est pas comptée, et l'écran le dit.
 */
export function PositionsOutcomeCard({
  strategy,
  currency,
}: {
  strategy: StrategyResultResponse;
  currency: string;
}) {
  const positions = strategy.performance?.positions;
  if (positions === undefined) {
    return (
      <Card isPanel title={TITLE} glossaryCode="win-rate">
        <p className="text-sm text-text-muted">
          {NOT_COMPUTED} : relancez-le pour compter ses positions gagnantes et perdantes.
        </p>
      </Card>
    );
  }
  const closed = positions.closedPositions;
  const flat = closed - positions.winningPositions - positions.losingPositions;
  const slices: DonutSlice[] = [
    {
      key: "won",
      label: "Gagnantes",
      value: positions.winningPositions,
      valueText: String(positions.winningPositions),
      shareText: share(positions.winningPositions, closed),
      colorRank: 0,
      color: "var(--gain)",
    },
    {
      key: "lost",
      label: "Perdantes",
      value: positions.losingPositions,
      valueText: String(positions.losingPositions),
      shareText: share(positions.losingPositions, closed),
      colorRank: 1,
      color: "var(--loss)",
    },
    ...(flat > 0
      ? [
          {
            key: "flat",
            label: "À l'équilibre",
            value: flat,
            valueText: String(flat),
            shareText: share(flat, closed),
            colorRank: 4,
            color: "var(--text-faint)",
          },
        ]
      : []),
  ];
  const figures = [
    {
      key: "profitFactor",
      label: <TermLabel label="Facteur de profit" code="profit-factor" />,
      value: profitFactorText(positions.profitFactor),
    },
    {
      key: "averageGain",
      label: "Gain moyen",
      value: amountOrNone(positions.averageGain, currency),
    },
    {
      key: "averageLoss",
      label: "Perte moyenne",
      value: amountOrNone(positions.averageLoss, currency),
    },
    {
      key: "best",
      label: "Meilleure position",
      value: amountOrNone(positions.bestPosition, currency),
    },
    {
      key: "worst",
      label: "Pire position",
      value: amountOrNone(positions.worstPosition, currency),
    },
  ];
  return (
    <Card isPanel title={TITLE} glossaryCode="win-rate">
      <div className="flex flex-col gap-4">
        {closed === 0 ? (
          <p className="text-sm text-text-muted">
            Aucune position refermée sur la période
            {positions.hasOpenPosition ? " : la seule position est restée ouverte." : "."}
          </p>
        ) : (
          <DonutChart
            label={`Positions refermées : ${strategy.name}`}
            slices={slices}
            totalText={String(closed)}
            totalLabel="refermées"
            size={128}
          />
        )}
        <dl
          aria-label={`Résultat des positions : ${strategy.name}`}
          className="flex flex-col divide-y divide-border border-t border-border"
        >
          {figures.map((figure) => (
            <div key={figure.key} className="flex items-baseline justify-between gap-3 py-2">
              <dt className="text-sm text-text-muted">{figure.label}</dt>
              <dd className="font-numeric text-sm text-text">{figure.value}</dd>
            </div>
          ))}
        </dl>
        {positions.hasOpenPosition && closed > 0 && (
          <p className="text-xs text-text-muted">
            Une position restée ouverte à la fin n'est pas comptée.
          </p>
        )}
      </div>
    </Card>
  );
}
