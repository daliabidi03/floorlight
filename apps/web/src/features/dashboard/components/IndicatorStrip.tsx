import { usePortfolioRisk } from "@/features/portfolios/hooks/usePortfolioRisk";
import { useRiskSnapshots } from "@/features/portfolios/hooks/useRiskSnapshots";
import { formatAmount, type ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatNumber, formatPlainNumber, formatRate } from "@/shared/i18n/format";
import type {
  PortfolioRiskResponse,
  RiskSnapshotResponse,
} from "@/shared/lib/api/generated/core-api";
import type { GlossaryCode } from "@/shared/lib/glossary";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { MutedDecimals } from "@/shared/ui/MutedDecimals";
import { Skeleton } from "@/shared/ui/Skeleton";
import { CountOnView } from "@/shared/ui/motion/CountOnView";

/** Les dernières exécutions mesurées, en mini-barres. */
const SHOWN_SNAPSHOTS = 12;

interface Indicator {
  label: string;
  code: GlossaryCode;
  value: string;
  /** Ce que la dernière exécution a changé, déjà écrit ; null si l'indicateur n'a pas d'historique. */
  change: string | null;
  /** Les valeurs après chaque exécution, de la plus ancienne à la plus récente. */
  history: number[];
  /** Le nombre exact et son écriture, pour compter jusqu'à lui à l'entrée en vue (EXT-109). */
  count: Count | null;
}

interface Count {
  target: number;
  format: (value: number) => string;
}

/** Un nombre et son écriture ; rien pour une valeur absente (« — » ne compte pas). */
function countOf(
  value: number | null | undefined,
  format: (value: number) => string,
): Count | null {
  return value === null || value === undefined ? null : { target: value, format };
}

/** Une suite de valeurs « après » d'un indicateur, dans l'ordre des exécutions. */
function historyOf(
  snapshots: RiskSnapshotResponse[],
  pick: (snapshot: RiskSnapshotResponse) => string | number | null,
): number[] {
  return snapshots
    .map(pick)
    .filter((value): value is string | number => value !== null)
    .map(Number);
}

function indicatorsOf(
  risk: PortfolioRiskResponse,
  snapshots: RiskSnapshotResponse[],
  currency: ReferenceCurrency,
): Indicator[] {
  const ordered = [...snapshots]
    .sort((left, right) => left.executedAt.localeCompare(right.executedAt))
    .slice(-SHOWN_SNAPSHOTS);
  const last = ordered.at(-1);
  const historical = risk.losses.find((loss) => loss.method === "HISTORICAL") ?? risk.losses[0];
  const confidence = formatPlainNumber(risk.confidence * 100);
  const optional = (value: number | null, format: (value: number) => string) =>
    value === null ? "—" : format(value);
  const varChange =
    last?.varAmount.before == null || last.varAmount.after == null
      ? null
      : `${formatAmount(Number(last.varAmount.after) - Number(last.varAmount.before), currency)} au dernier ordre`;
  const volatilityChange =
    last?.volatility.before == null || last.volatility.after == null
      ? null
      : `${formatNumber((Number(last.volatility.after) - Number(last.volatility.before)) * 100, 2)} pts au dernier ordre`;
  const diversificationChange =
    last?.diversification.before == null || last.diversification.after == null
      ? null
      : `${formatPlainNumber(last.diversification.after - last.diversification.before)} au dernier ordre`;
  return [
    {
      label: `VaR ${confidence} % ${formatPlainNumber(risk.horizonDays)} j`,
      code: "value-at-risk",
      value: historical === undefined ? "—" : formatAmount(historical.valueAtRisk, currency),
      change: varChange,
      history: historyOf(ordered, (snapshot) => snapshot.varAmount.after),
      count: countOf(historical === undefined ? null : Number(historical.valueAtRisk), (value) =>
        formatAmount(value.toFixed(2), currency),
      ),
    },
    {
      label: "Volatilité",
      code: "volatility",
      value: optional(risk.annualizedVolatility, (value) => formatRate(value)),
      change: volatilityChange,
      history: historyOf(ordered, (snapshot) => snapshot.volatility.after),
      count: countOf(risk.annualizedVolatility, formatRate),
    },
    {
      label: "Sharpe",
      code: "sharpe-ratio",
      value: optional(risk.sharpeRatio, (value) => formatNumber(value, 2)),
      change: null,
      history: [],
      count: countOf(risk.sharpeRatio, (value) => formatNumber(value, 2)),
    },
    {
      label: "Sortino",
      code: "sortino-ratio",
      value: optional(risk.sortinoRatio, (value) => formatNumber(value, 2)),
      change: null,
      history: [],
      count: countOf(risk.sortinoRatio, (value) => formatNumber(value, 2)),
    },
    {
      label: "Baisse maximale",
      code: "max-drawdown",
      value: optional(risk.maxDrawdown, (value) => formatRate(value)),
      change: null,
      history: [],
      count: countOf(risk.maxDrawdown, formatRate),
    },
    {
      label: "Bêta",
      code: "beta",
      value: optional(risk.beta, (value) => formatNumber(value, 2)),
      change: null,
      history: [],
      count: countOf(risk.beta, (value) => formatNumber(value, 2)),
    },
    {
      label: "Diversification",
      code: "diversification-score",
      value: optional(risk.diversificationScore, (value) => `${formatPlainNumber(value)}/100`),
      change: diversificationChange,
      history: historyOf(ordered, (snapshot) => snapshot.diversification.after),
      count: countOf(
        risk.diversificationScore,
        (value) => `${formatPlainNumber(Math.round(value))}/100`,
      ),
    },
  ];
}

/** Les mini-barres d'un indicateur : la hauteur seule compte, rapportée à la plus grande. */
function MiniBars({ history }: { history: number[] }) {
  const largest = Math.max(...history.map(Math.abs), 0);
  return (
    <span aria-hidden="true" className="flex h-6 items-end gap-[2px]">
      {history.map((value, index) => (
        <span
          // Les valeurs se répètent : le rang distingue chaque barre
          key={index}
          className="w-1.5 rounded-full bg-text-muted/50 last:bg-accent"
          style={{ height: `${String(largest === 0 ? 8 : 8 + (Math.abs(value) / largest) * 92)}%` }}
        />
      ))}
    </span>
  );
}

/**
 * La bande des indicateurs du tableau de bord (EXT-89) : sept indicateurs de risque séparés par des
 * filets ; un libellé court avec ⓘ, le chiffre en grand, ce que le dernier ordre a changé et
 * l'historique en mini-barres quand le serveur en garde un (RSK-04). Tout est calculé par le
 * serveur (RSK-02).
 */
export function IndicatorStrip({
  portfolioId,
  currency,
}: {
  portfolioId: string;
  currency: ReferenceCurrency;
}) {
  const { risk } = usePortfolioRisk(portfolioId);
  const { snapshots } = useRiskSnapshots(portfolioId);
  if (risk === null) {
    return <Skeleton className="h-32 w-full rounded-card" />;
  }
  const indicators = indicatorsOf(risk, snapshots ?? [], currency);
  return (
    <section
      aria-label="Indicateurs de risque"
      className="grid grid-cols-2 overflow-hidden rounded-card border border-border bg-surface-1 sm:grid-cols-4 xl:grid-cols-7"
    >
      {indicators.map((indicator) => (
        <dl
          key={indicator.label}
          className="flex min-w-0 flex-col gap-1.5 border-b border-l border-border px-4 py-4 last:col-span-2 sm:py-5 sm:last:col-span-1 [&:nth-child(2n+1)]:border-l-0 sm:[&:nth-child(2n+1)]:border-l sm:[&:nth-child(4n+1)]:border-l-0 xl:border-b-0 xl:[&:nth-child(4n+1)]:border-l xl:first:border-l-0"
        >
          <dt className="flex items-center gap-0.5 text-xs text-text-muted">
            {indicator.label}
            <InfoBubble code={indicator.code} label={indicator.label} />
          </dt>
          <dd className="font-numeric text-lg whitespace-nowrap text-text">
            {indicator.count === null ? (
              <MutedDecimals text={indicator.value} />
            ) : (
              <CountOnView target={indicator.count.target} format={indicator.count.format}>
                <MutedDecimals text={indicator.value} />
              </CountOnView>
            )}
          </dd>
          {(indicator.change !== null || indicator.history.length > 1) && (
            <dd className="flex items-end justify-between gap-2">
              <span className="text-xs text-text-muted">{indicator.change ?? ""}</span>
              {indicator.history.length > 1 && <MiniBars history={indicator.history} />}
            </dd>
          )}
        </dl>
      ))}
    </section>
  );
}
