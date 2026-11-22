import { formatNumber } from "@/shared/i18n/format";
import type { StrategyResultResponse } from "@/shared/lib/api/generated/market-engine";
import { TermLabel } from "@/shared/ui/TermLabel";

import { money } from "../utils/backtest-format";
import { BACKTEST_MEASURES, type Measure } from "../utils/backtest-measures";

/** Les six chiffres en grand (EXT-232) : seulement des mesures que le moteur calcule déjà. */
const PRIMARY_KEYS = [
  "totalReturn",
  "annualizedReturn",
  "sharpe",
  "maxDrawdown",
  "trades",
  "finalValue",
] as const;
const SECONDARY_KEYS = ["volatility", "fees", "costs"] as const;

function measuresOf(keys: readonly string[]): Measure[] {
  return keys.flatMap((key) => BACKTEST_MEASURES.filter((measure) => measure.key === key));
}

function FigureLabel({ measure }: { measure: Pick<Measure, "label" | "glossaryCode"> }) {
  return measure.glossaryCode === undefined ? (
    measure.label
  ) : (
    <TermLabel label={measure.label} code={measure.glossaryCode} />
  );
}

/** Un montant : la devise en petit après le nombre, pour que le nombre tienne dans sa case. */
function FigureValue({ text, currency }: { text: string; currency: string }) {
  // Intl sépare la devise par une espace insécable : \s la reconnaît
  const amount = new RegExp(`^(.*)\\s${currency}$`, "u").exec(text);
  if (amount?.[1] === undefined) {
    return text;
  }
  return (
    <>
      {amount[1]}
      <span className="ml-1 inline-block text-sm text-text-muted">{currency}</span>
    </>
  );
}

/**
 * Les chiffres de la stratégie détaillée (EXT-232, d'après la bande de chiffres d'un poste de
 * backtest) : six en grand, puis les secondaires, dont le capital de départ et le nombre de séances.
 * Des cases séparées d'un filet : la grille passe de deux à six colonnes sans bordure en trop.
 */
export function BacktestFigures({
  strategy,
  currency,
  initialCapital,
}: {
  strategy: StrategyResultResponse;
  currency: string;
  initialCapital: string;
}) {
  const metrics = strategy.metrics;
  const secondary = [
    ...measuresOf(SECONDARY_KEYS).map((measure) => ({
      key: measure.key,
      label: <FigureLabel measure={measure} />,
      value: measure.textOf(metrics, currency),
    })),
    {
      key: "initialCapital",
      label: <TermLabel label="Capital de départ" code="initial-capital" />,
      value: money(initialCapital, currency),
    },
    { key: "tradingDays", label: "Séances", value: formatNumber(metrics.tradingDays, 0) },
  ];
  return (
    <div className="flex flex-col gap-3">
      <dl
        aria-label={`Chiffres clés : ${strategy.name}`}
        className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-border bg-border sm:grid-cols-3 2xl:grid-cols-6"
      >
        {measuresOf(PRIMARY_KEYS).map((measure) => (
          <div
            key={measure.key}
            className="@container flex min-w-0 flex-col gap-1 bg-surface-1 px-4 py-3"
          >
            {/* Deux lignes réservées au libellé : les valeurs d'une rangée restent alignées */}
            <dt className="flex min-h-[2lh] items-start text-xs text-text-muted">
              <FigureLabel measure={measure} />
            </dt>
            {/* La taille suit la case (unités de conteneur) ; la devise passe à la ligne s'il le faut, le
                nombre jamais (ses espaces sont insécables) */}
            <dd className="font-numeric text-[clamp(1.125rem,11cqi,1.5rem)] leading-tight text-text">
              <FigureValue text={measure.textOf(metrics, currency)} currency={currency} />
            </dd>
          </div>
        ))}
      </dl>
      <dl
        aria-label={`Autres chiffres : ${strategy.name}`}
        className="grid grid-cols-2 gap-x-4 gap-y-2 px-1 sm:grid-cols-3 2xl:grid-cols-5"
      >
        {secondary.map((figure) => (
          <div key={figure.key} className="flex min-w-0 flex-col">
            <dt className="flex min-h-6 items-start text-xs text-text-muted">{figure.label}</dt>
            <dd className="font-numeric text-sm text-text">{figure.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
