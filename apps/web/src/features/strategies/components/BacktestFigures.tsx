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
 * Les six grands chiffres de la stratégie détaillée, sous la courbe (EXT-236-R2, image 1), chacun
 * avec une ligne en mots simples. Des cases séparées d'un filet : trois colonnes, six sur une seule
 * rangée quand le panneau a la place (requête de conteneur).
 */
export function BacktestFigures({
  strategy,
  currency,
}: {
  strategy: StrategyResultResponse;
  currency: string;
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
  return (
    <div className="@container">
      <dl
        aria-label={`Chiffres clés : ${strategy.name}`}
        className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-border bg-border sm:grid-cols-3 @3xl:grid-cols-6"
      >
        {primary.map((figure) => (
          <div key={figure.key} className="@container flex min-w-0 flex-col gap-1 bg-surface-1 p-3">
            {/* Hauteur fixe de deux lignes serrées, bulle comprise (32 px) : les valeurs d'une
                rangée restent alignées, même quand la bulle passe à la ligne */}
            <dt className="h-8 text-xs leading-4 font-medium text-text">
              <KeyFigureLabel label={figure.label} glossaryCode={figure.glossaryCode} />
            </dt>
            {/* La taille suit la case (unités de conteneur) ; le nombre ne se coupe jamais (ses
                espaces sont insécables). Sans chiffre (« Non calculé »), un texte discret */}
            {/\d/.test(figure.value) ? (
              <dd className="font-numeric text-[clamp(1.125rem,11cqi,1.375rem)] leading-tight text-text">
                <FigureValue text={figure.value} currency={currency} />
              </dd>
            ) : (
              <dd className="py-0.5 text-sm text-text-muted">{figure.value}</dd>
            )}
            <dd className="text-xs leading-4 text-text-muted">{figure.plain}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/**
 * Les autres chiffres de la stratégie détaillée (valeur finale, volatilité, frais, coûts, capital,
 * séances), en lignes libellé / valeur dans le journal de stratégie (image 1, colonne de droite).
 */
export function BacktestSecondaryFigures({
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
    {
      key: "initialCapital",
      label: <TermLabel label="Capital de départ" code="initial-capital" />,
      value: money(initialCapital, currency),
    },
    ...measuresOf(SECONDARY_KEYS).map((measure) => ({
      key: measure.key,
      label: <FigureLabel label={measure.label} glossaryCode={measure.glossaryCode} />,
      value: measure.textOf(metrics, currency),
    })),
  ];
  return (
    // Une colonne : le libellé à gauche, sa bulle collée au dernier mot, la valeur à droite
    // (critique du 23/11/2026 : sur deux colonnes, les valeurs n'étaient pas alignées)
    <dl
      aria-label={`Autres chiffres : ${strategy.name}`}
      className="flex flex-col divide-y divide-border"
    >
      {secondary.map((figure) => (
        <div key={figure.key} className="flex items-baseline justify-between gap-3 py-1.5">
          <dt className="min-w-0 text-sm text-text-muted">{figure.label}</dt>
          <dd className="shrink-0 font-numeric text-sm whitespace-nowrap text-text">
            {figure.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
