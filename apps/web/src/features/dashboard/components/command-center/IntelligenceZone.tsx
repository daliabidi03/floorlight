import type { ReactNode } from "react";
import { Link } from "react-router";

import { canOpen } from "@/app/navigation";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import type {
  BacktestPreviewResponse,
  IntelligenceResponse,
  ModelPreviewResponse,
  PredictionPreviewResponse,
  StressPreviewResponse,
} from "@/shared/lib/api/generated/core-api";
import { countOf, formatDate, formatPercent, formatRate } from "@/shared/i18n/format";
import { DataBadge } from "@/shared/ui/DataBadge";

/** Les teintes des séries (Okabe-Ito, ADR-019 D7), dans l'ordre. */
const SERIES = [
  "var(--chart-3)",
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-4)",
  "var(--chart-6)",
];
/** Le tracé d'un aperçu, en unités du viewBox ; aucun texte dans le SVG. */
const WIDTH = 160;
const HEIGHT = 56;

function line(values: number[], low: number, high: number): string {
  const span = high - low || 1;
  return values
    .map((value, index) => {
      const x = values.length === 1 ? 0 : (index / (values.length - 1)) * WIDTH;
      const y = HEIGHT - 4 - ((value - low) / span) * (HEIGHT - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

/** Une entrée de l'espace d'intelligence : son nom, son aperçu, ce qu'il montre, où le voir. */
function Tile({
  to,
  section,
  title,
  meta,
  isExample,
  children,
}: {
  to: string;
  section: string;
  title: string;
  meta: string;
  isExample: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      to={to}
      className="flex min-w-0 flex-col gap-1 rounded-card border border-border bg-surface-1 p-2.5 text-text hover:border-text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span className="flex items-center justify-between gap-2">
        <span className="section-label text-accent-text">{section}</span>
        {isExample && <DataBadge kind="example" />}
      </span>
      <span aria-hidden="true" className="block h-5">
        {children}
      </span>
      <span className="line-clamp-2 text-sm leading-tight font-medium">{title}</span>
      {/* Une ligne, comme le titre : la phrase entière reste dans l'infobulle (EXT-243) */}
      <span data-truncatable="" title={meta} className="truncate text-xs text-text-muted">
        <span>{meta}</span>
      </span>
    </Link>
  );
}

/** Le dernier backtest : chaque stratégie, l'achat-conservation en pointillé gris. */
function StrategyCurves({ backtest }: { backtest: BacktestPreviewResponse | null }) {
  const strategies = backtest?.strategies ?? [
    {
      name: "Exemple A",
      isBuyAndHold: true,
      totalReturn: 0,
      points: [100, 101, 103, 102, 106, 108],
    },
    {
      name: "Exemple B",
      isBuyAndHold: false,
      totalReturn: 0,
      points: [100, 103, 102, 108, 111, 116],
    },
  ];
  const all = strategies.flatMap((strategy) => strategy.points);
  const low = Math.min(...all);
  const high = Math.max(...all);
  // Les stratégies comparées prennent les teintes dans l'ordre ; l'achat-conservation reste gris
  const compared = strategies.filter((strategy) => !strategy.isBuyAndHold);
  return (
    <svg
      viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
      preserveAspectRatio="none"
      className="size-full"
    >
      {strategies.map((strategy) => (
        <polyline
          key={strategy.name}
          points={line(strategy.points, low, high)}
          fill="none"
          stroke={
            strategy.isBuyAndHold
              ? "var(--text-muted)"
              : SERIES[compared.indexOf(strategy) % SERIES.length]
          }
          strokeWidth={strategy.isBuyAndHold ? 1.2 : 1.6}
          strokeDasharray={strategy.isBuyAndHold ? "3 3" : undefined}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

/** La dernière prédiction : la valeur attendue et son intervalle, en éventail. */
function PredictionFan({ prediction }: { prediction: PredictionPreviewResponse | null }) {
  const lower = prediction?.lowerChange ?? -0.03;
  const upper = prediction?.upperChange ?? 0.04;
  const expected = prediction?.expectedChange ?? 0.005;
  const span = Math.max(Math.abs(lower), Math.abs(upper)) || 1;
  const y = (change: number) => HEIGHT / 2 - (change / span) * (HEIGHT / 2 - 4);
  const start = WIDTH * 0.45;
  return (
    <svg
      viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
      preserveAspectRatio="none"
      className="size-full"
    >
      <polygon
        points={`${String(start)},${String(y(0))} ${String(WIDTH)},${String(y(upper))} ${String(WIDTH)},${String(y(lower))}`}
        fill="var(--info)"
        fillOpacity={0.18}
      />
      <polyline
        points={`0,${String(y(0))} ${String(start)},${String(y(0))}`}
        fill="none"
        stroke="var(--text)"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
      />
      <polyline
        points={`${String(start)},${String(y(0))} ${String(WIDTH)},${String(y(expected))}`}
        fill="none"
        stroke="var(--info-text)"
        strokeWidth={1.4}
        strokeDasharray="3 3"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** Le dernier stress test : la solvabilité la plus basse de chaque banque, et le minimum de 10 %. */
function SolvencyBars({ stress }: { stress: StressPreviewResponse | null }) {
  const minimum = stress?.minimumSolvency ?? 0.1;
  const banks = stress?.banks.map((bank) => bank.worstSolvency) ?? [0.14, 0.12, 0.16, 0.09, 0.13];
  const top = Math.max(minimum * 1.6, ...banks);
  const barWidth = WIDTH / Math.max(banks.length, 1) - 6;
  const yOf = (ratio: number) => HEIGHT - (ratio / top) * HEIGHT;
  return (
    <svg
      viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
      preserveAspectRatio="none"
      className="size-full"
    >
      {banks.map((ratio, index) => (
        <rect
          key={index}
          x={index * (barWidth + 6) + 3}
          y={yOf(Math.max(ratio, 0))}
          width={barWidth}
          height={HEIGHT - yOf(Math.max(ratio, 0))}
          rx={2}
          fill={ratio < minimum ? "var(--loss)" : "var(--info)"}
        />
      ))}
      <line
        x1={0}
        x2={WIDTH}
        y1={yOf(minimum)}
        y2={yOf(minimum)}
        stroke="var(--warning)"
        strokeDasharray="4 3"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** Le dernier modèle publié en mosaïque : un pavé par ligne, à sa part. */
function ModelMosaic({ model }: { model: ModelPreviewResponse | null }) {
  const weights = model?.lines.map((weightLine) => Number(weightLine.weight)) ?? [
    0.4, 0.25, 0.15, 0.12, 0.08,
  ];
  const total = weights.reduce((sum, weight) => sum + weight, 0) || 1;
  // Le bord gauche de chaque pavé : la somme des parts qui le précèdent
  const lefts = weights.map(
    (_, index) =>
      (weights.slice(0, index).reduce((sum, weight) => sum + weight, 0) / total) * WIDTH,
  );
  return (
    <svg
      viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
      preserveAspectRatio="none"
      className="size-full"
    >
      {weights.map((weight, index) => (
        <rect
          key={index}
          x={lefts[index]}
          y={0}
          width={Math.max((weight / total) * WIDTH - 2, 0)}
          height={HEIGHT}
          rx={2}
          fill={SERIES[index % SERIES.length]}
        />
      ))}
    </svg>
  );
}

/**
 * Zone E, l'espace d'intelligence (EXT-243, B.6) : quatre entrées, chacune avec un aperçu de ses
 * vraies données ; sans donnée, un exemple marqué « Exemple » et un lien pour commencer. Seulement
 * les entrées que le rôle peut ouvrir.
 */
export function IntelligenceZone({ intelligence }: { intelligence: IntelligenceResponse }) {
  const { hasPermission } = useCurrentUser();
  const { backtest, prediction, agent, stressTest, model } = intelligence;
  const stressPath =
    stressTest?.isPublished === false ? "/stress-testing" : "/stress-testing/published";
  const tiles = [
    {
      to: "/strategies",
      node: (
        <Tile
          key="strategies"
          to="/strategies"
          section="Stratégies"
          title={
            backtest === null
              ? "Comparer quatre classiques"
              : `${countOf(backtest.strategies.length, "stratégie", "stratégies")} comparées`
          }
          meta={
            backtest === null
              ? "Backtest frais compris"
              : `${backtest.symbol}, face à l'achat-conservation, frais compris`
          }
          isExample={backtest === null}
        >
          <StrategyCurves backtest={backtest} />
        </Tile>
      ),
    },
    {
      to: "/my-analyses",
      node: (
        <Tile
          key="research"
          to="/my-analyses"
          section="Recherche IA"
          title={
            prediction === null
              ? "Prédiction, sentiment, agent"
              : `${prediction.symbol} ${formatPercent(prediction.expectedChange)} à ${String(prediction.horizonSessions)} séances`
          }
          meta={
            prediction === null
              ? agent === null
                ? "Avec son intervalle et ses limites"
                : `Agent ${agent.algorithm} sur ${agent.symbol}, du ${formatDate(agent.computedAt)}`
              : `${formatPercent(prediction.lowerChange)} à ${formatPercent(prediction.upperChange)} à ${formatRate(prediction.intervalLevel, 0)} · v${String(prediction.modelVersion)} du ${formatDate(prediction.createdAt)}`
          }
          isExample={prediction === null && agent === null}
        >
          <PredictionFan prediction={prediction} />
        </Tile>
      ),
    },
    {
      to: stressPath,
      node: (
        <Tile
          key="risk"
          to={stressPath}
          section="Risk & Quant Lab"
          title={stressTest === null ? "Stress test des banques" : stressTest.title}
          meta={
            stressTest === null
              ? "Minimum de solvabilité de 10 %"
              : `${countOf(stressTest.banks.length, "banque", "banques")} · minimum BCT ${formatRate(stressTest.minimumSolvency, 0)}`
          }
          isExample={stressTest === null}
        >
          <SolvencyBars stress={stressTest} />
        </Tile>
      ),
    },
    {
      to: "/structuring",
      node: (
        <Tile
          key="engineering"
          to="/structuring"
          section="Ingénierie de portefeuille"
          title={model === null ? "Modèles, VaR, diversification" : model.name}
          meta={
            model === null
              ? "Un modèle publié, en mosaïque"
              : `${countOf(model.lines.length, "ligne", "lignes")} · modèle publié`
          }
          isExample={model === null}
        >
          <ModelMosaic model={model} />
        </Tile>
      ),
    },
  ].filter((tile) => canOpen(tile.to, hasPermission));
  return (
    <section
      aria-labelledby="zone-intelligence"
      className="grid min-w-0 grid-cols-1 content-start gap-2 sm:grid-cols-2 xl:grid-cols-4"
    >
      <h2 id="zone-intelligence" className="sr-only">
        Espace d'intelligence
      </h2>
      {tiles.map((tile) => tile.node)}
      {(prediction !== null || agent !== null) && (
        // L'avertissement de toute prédiction affichée (CLAUDE.md §10)
        <p className="text-xs text-text-muted sm:col-span-2 xl:col-span-4">
          Simulation éducative — pas un conseil en investissement
        </p>
      )}
    </section>
  );
}
