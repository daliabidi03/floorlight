import { formatNumber } from "@/shared/i18n/format";
import type { StrategyResultResponse } from "@/shared/lib/api/generated/market-engine";
import type { GlossaryCode } from "@/shared/lib/glossary";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { TermLabel } from "@/shared/ui/TermLabel";

import { money } from "../utils/backtest-format";
import { BACKTEST_MEASURES, type Measure } from "../utils/backtest-measures";
import { winRateFigure } from "../utils/backtest-performance";

/**
 * Les six chiffres en grand (EXT-232, EXT-236) : rendement, rendement annualisé, Sharpe, drawdown
 * maximal, taux de réussite (calculé par le moteur, EXT-237) et transactions ; chacun avec son nom
 * professionnel et, dessous, ce qu'il veut dire en mots simples (§ 8.1 de la demande).
 */
const PRIMARY = [
  { key: "totalReturn", plain: "Gain ou perte sur la période" },
  { key: "annualizedReturn", plain: "Par an, en moyenne composée" },
  { key: "sharpe", plain: "Rendement ajusté au risque" },
  { key: "maxDrawdown", plain: "Perte maximale depuis un sommet" },
  { key: "trades", plain: "Ordres exécutés" },
] as const;
const SECONDARY_KEYS = ["finalValue", "volatility", "fees", "costs"] as const;
const WIN_RATE_POSITION = 4;

function measuresOf(keys: readonly string[]): Measure[] {
  return keys.flatMap((key) => BACKTEST_MEASURES.filter((measure) => measure.key === key));
}

function FigureLabel({ label, glossaryCode }: { label: string; glossaryCode?: GlossaryCode }) {
  return glossaryCode === undefined ? label : <TermLabel label={label} code={glossaryCode} />;
}

/**
 * Le libellé d'un grand chiffre, sa bulle ⓘ dans le fil du texte : sur deux lignes, elle suit le
 * dernier mot au lieu d'être rejetée au bord de la case (critique du 23/11/2026).
 */
function KeyFigureLabel({ label, glossaryCode }: { label: string; glossaryCode?: GlossaryCode }) {
  return (
    <>
      {label}
      {glossaryCode !== undefined && (
        <span className="ml-1 inline-block align-middle">
          <InfoBubble code={glossaryCode} label={label} />
        </span>
      )}
    </>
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

interface Figure {
  key: string;
  label: string;
  glossaryCode?: GlossaryCode;
  value: string;
  plain: string;
}

/**
 * Les chiffres de la stratégie détaillée : six en grand, sur trois colonnes, chacun avec une ligne en
 * mots simples, puis les secondaires (valeur finale, volatilité, frais, coûts, capital, séances).
 * Des cases séparées d'un filet : la grille passe de deux à trois colonnes sans bordure en trop.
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
  const primary: Figure[] = PRIMARY.flatMap(({ key, plain }) =>
    measuresOf([key]).map((measure) => ({
      key: measure.key,
      label: measure.label,
      glossaryCode: measure.glossaryCode,
      value: measure.textOf(metrics, currency),
      plain,
    })),
  );
  const winRate = winRateFigure(strategy);
  primary.splice(WIN_RATE_POSITION, 0, {
    key: "winRate",
    label: "Taux de réussite",
    glossaryCode: "win-rate",
    value: winRate.value,
    plain: winRate.note,
  });
  const secondary = [
    ...measuresOf(SECONDARY_KEYS).map((measure) => ({
      key: measure.key,
      label: <FigureLabel label={measure.label} glossaryCode={measure.glossaryCode} />,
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
    <div className="flex flex-col gap-4">
      <dl
        aria-label={`Chiffres clés : ${strategy.name}`}
        className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-border bg-border sm:grid-cols-3"
      >
        {primary.map((figure) => (
          <div
            key={figure.key}
            className="@container flex min-w-0 flex-col gap-1.5 bg-surface-1 px-3.5 py-3.5"
          >
            {/* Hauteur fixe de deux lignes, bulle comprise (44 px) : les valeurs d'une rangée restent
                sur la même ligne, même quand la bulle passe à la ligne */}
            <dt className="h-11 text-xs font-medium text-text">
              <KeyFigureLabel label={figure.label} glossaryCode={figure.glossaryCode} />
            </dt>
            {/* La taille suit la case (unités de conteneur) ; le nombre ne se coupe jamais (ses
                espaces sont insécables) */}
            <dd className="font-numeric text-[clamp(1.25rem,13cqi,1.5rem)] leading-tight text-text">
              <FigureValue text={figure.value} currency={currency} />
            </dd>
            <dd className="text-xs text-text-muted">{figure.plain}</dd>
          </div>
        ))}
      </dl>
      <dl
        aria-label={`Autres chiffres : ${strategy.name}`}
        className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3"
      >
        {secondary.map((figure) => (
          <div key={figure.key} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-xs text-text-muted">{figure.label}</dt>
            <dd className="font-numeric text-sm text-text">{figure.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
