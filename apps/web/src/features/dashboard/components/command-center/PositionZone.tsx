import { Link } from "react-router";

import { portfolioName } from "@/features/portfolios/utils/portfolio-label";
import { rayColorOf } from "@/features/portfolios/utils/asset-class-rays";
import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import type {
  ActivePortfolioResponse,
  CurvePointResponse,
  PositionZoneResponse,
} from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { trendOf } from "@/shared/lib/trend";
import {
  formatDate,
  formatMoney,
  formatNumber,
  formatPercent,
  formatRate,
  isCurrencyCode,
} from "@/shared/i18n/format";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { MutedDecimals } from "@/shared/ui/MutedDecimals";
import { SelectField } from "@/shared/ui/SelectField";
import { TrendIcon } from "@/shared/ui/TrendIcon";

import { natureKindsOf } from "../../utils/market-nature";
import { ZONE_LINK } from "./zone-styles";
import { PositionRiskLight } from "./PositionRiskLight";
import { ZoneHeading } from "./ZoneHeading";

const CASH = "CASH";
const TONE_TEXT = {
  up: "text-gain-text",
  down: "text-loss-text",
  flat: "text-text-muted",
} as const;
/** Taille du tracé de la mini-courbe (unités du viewBox ; aucun texte dans le SVG). */
const CURVE_WIDTH = 360;
const CURVE_HEIGHT = 64;

function money(value: number | string, currency: string): string {
  return isCurrencyCode(currency) ? formatMoney(value, currency) : `${String(value)} ${currency}`;
}

/** Les deux courbes ramenées à 100 au premier jour qu'elles ont en commun. */
function rebased(portfolio: CurvePointResponse[], benchmark: CurvePointResponse[]) {
  const benchmarkByDay = new Map(benchmark.map((point) => [point.day, point.value]));
  const common = portfolio.filter((point) => benchmarkByDay.has(point.day));
  const first = common[0];
  const firstBenchmark = first === undefined ? undefined : benchmarkByDay.get(first.day);
  if (
    first === undefined ||
    firstBenchmark === undefined ||
    first.value <= 0 ||
    firstBenchmark <= 0
  ) {
    return null;
  }
  return {
    since: first.day,
    portfolio: common.map((point) => (point.value / first.value) * 100),
    benchmark: common.map(
      (point) => ((benchmarkByDay.get(point.day) ?? firstBenchmark) / firstBenchmark) * 100,
    ),
  };
}

function polyline(values: number[], low: number, high: number): string {
  const span = high - low || 1;
  return values
    .map((value, index) => {
      const x = values.length === 1 ? 0 : (index / (values.length - 1)) * CURVE_WIDTH;
      const y = CURVE_HEIGHT - 3 - ((value - low) / span) * (CURVE_HEIGHT - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

/** La mini-courbe du portefeuille face à l'indice de référence, ramenés au même départ. */
function PositionCurve({ active }: { active: ActivePortfolioResponse }) {
  const curves = rebased(active.curve, active.benchmarkCurve);
  if (curves === null || curves.portfolio.length < 2) {
    return null;
  }
  const all = [...curves.portfolio, ...curves.benchmark];
  const low = Math.min(...all);
  const high = Math.max(...all);
  const benchmarkName = active.benchmarkName ?? "l'indice de référence";
  return (
    <figure className="m-0 flex flex-col gap-1">
      <svg
        viewBox={`0 0 ${String(CURVE_WIDTH)} ${String(CURVE_HEIGHT)}`}
        preserveAspectRatio="none"
        className="h-10 w-full"
        role="img"
        aria-label={`Valeur du portefeuille depuis le ${formatDate(curves.since)}, face au ${benchmarkName} ramené au même départ.`}
      >
        <polyline
          points={polyline(curves.benchmark, low, high)}
          fill="none"
          stroke="var(--text-muted)"
          strokeWidth={1.3}
          strokeDasharray="4 3"
          vectorEffect="non-scaling-stroke"
        />
        <polyline
          points={polyline(curves.portfolio, low, high)}
          fill="none"
          stroke="var(--gain)"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <figcaption className="flex flex-wrap gap-x-2 text-xs whitespace-nowrap text-text-muted">
        <span>Depuis le {formatDate(curves.since)}</span>
        <span className="inline-flex items-center gap-1">
          <span aria-hidden="true" className="inline-block h-0.5 w-4 bg-gain" />
          Portefeuille
        </span>
        <span className="inline-flex items-center gap-1">
          <span
            aria-hidden="true"
            className="inline-block w-4 border-t border-dashed border-text-muted"
          />
          {active.benchmarkName ?? "Indice"}
        </span>
      </figcaption>
    </figure>
  );
}

/** L'exposition : la part investie, et sa répartition par classe d'actifs. */
function ExposureBar({ active }: { active: ActivePortfolioResponse }) {
  const invested = active.exposure.filter(
    (share) => share.assetClass !== CASH && Number(share.share) > 0,
  );
  const investedShare = invested.reduce((sum, share) => sum + Number(share.share), 0);
  return (
    <div className="flex flex-col gap-1.5">
      {/* La légende sur la ligne du libellé : les trois blocs tiennent dans 1 440 × 900 (EXT-246) */}
      <div className="flex flex-wrap justify-between gap-x-3 text-xs text-text-muted">
        <div className="flex flex-wrap gap-x-3">
          <span>Exposition</span>
          <ul className="flex flex-wrap gap-x-2 gap-y-0.5">
            {invested.map((share) => (
              <li key={share.assetClass} className="inline-flex items-center gap-1">
                <span
                  aria-hidden="true"
                  className="inline-block size-2.5 rounded-[2px]"
                  style={{ background: rayColorOf(share.assetClass) }}
                />
                {ASSET_CLASS_LABELS[share.assetClass as keyof typeof ASSET_CLASS_LABELS].plural}{" "}
                <span className="font-numeric">{formatRate(Number(share.share), 0)}</span>
              </li>
            ))}
          </ul>
        </div>
        <span>
          <span className="font-numeric text-text">{formatRate(investedShare, 0)}</span> investi
        </span>
      </div>
      <div
        aria-hidden="true"
        className="flex h-2.5 gap-0.5 overflow-hidden rounded-field bg-surface-2"
      >
        {invested.map((share) => (
          <span
            key={share.assetClass}
            style={{
              width: `${String(Number(share.share) * 100)}%`,
              background: rayColorOf(share.assetClass),
            }}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Zone B, Votre position (EXT-243, B.3) : la valeur du portefeuille affiché, le chiffre dominant de
 * la page, sa variation du jour, sa courbe face à l'indice, son exposition, puis liquidités,
 * capital virtuel et VaR 95 % à 1 jour. Argent virtuel.
 */
export function PositionZone({
  position,
  onChoosePortfolio,
}: {
  position: PositionZoneResponse;
  onChoosePortfolio: (portfolioId: string) => void;
}) {
  const active = position.active;
  return (
    <section
      aria-labelledby="zone-position"
      className="flex min-w-0 flex-col gap-1.5 rounded-card border hero-panel px-5 pt-4 pb-3 lg:col-span-7"
    >
      <ZoneHeading id="zone-position" title="Votre position">
        {active !== null && (
          <Link to={`/portfolios?portfolio=${active.portfolio.id}`} className={ZONE_LINK}>
            Voir le portefeuille
          </Link>
        )}
      </ZoneHeading>
      {active !== null && position.portfolios.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <SelectField
            label="Portefeuille affiché"
            isLabelHidden
            className="min-w-0 flex-1 basis-40"
            value={active.portfolio.id}
            onChange={(event) => {
              onChoosePortfolio(event.target.value);
            }}
            options={position.portfolios.map((choice) => ({
              value: choice.id,
              label: portfolioName(choice.name),
            }))}
          />
        </div>
      )}
      {active === null ? (
        <div className="flex flex-1 flex-col items-start justify-center gap-3">
          <p className="text-sm text-text-muted">
            Ouvrez un portefeuille virtuel pour le suivre ici.
          </p>
          <ButtonLink to="/portfolios">Ouvrir un portefeuille</ButtonLink>
        </div>
      ) : (
        <PositionFigures active={active} />
      )}
    </section>
  );
}

/**
 * La nature des chiffres de la zone (relecture n° 2) : l'argent est toujours virtuel ; la courbe et
 * la VaR disent aussi quand leurs cours sont simulés, rejoués ou synthétiques. Les badges restent
 * sur la ligne du libellé et le choix du portefeuille porte un libellé réservé aux lecteurs
 * d'écran : les cinq zones de l'apprenant tiennent ainsi dans un écran de 1 440 × 900 (EXT-243).
 */
function PositionNature({ active }: { active: ActivePortfolioResponse }) {
  const kinds = new Set([
    ...natureKindsOf(active.marketMode, active.hasSyntheticHistory),
    ...(active.valueAtRisk === null
      ? []
      : natureKindsOf(active.valueAtRisk.marketMode, active.valueAtRisk.hasSyntheticHistory)),
  ]);
  return (
    <p className="flex flex-wrap gap-1.5">
      <DataBadge kind="simulated-execution" />
      {[...kinds].map((kind) => (
        <DataBadge key={kind} kind={kind} />
      ))}
    </p>
  );
}

function PositionFigures({ active }: { active: ActivePortfolioResponse }) {
  const currency = active.portfolio.referenceCurrency;
  const change = active.dayChange;
  const trend = change === null ? "flat" : trendOf(change.simpleReturn);
  return (
    <>
      <div>
        {/* La nature des chiffres sur la ligne du libellé (EXT-243, jury : la zone fixait la
        hauteur de la rangée et repoussait le Radar) */}
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <p className="text-xs text-text-muted">Valeur du portefeuille</p>
          <PositionNature active={active} />
        </div>
        <p className="font-numeric text-[clamp(1.75rem,2.6vw,2.5rem)] leading-none font-medium tracking-tight text-text">
          <MutedDecimals text={money(active.totalValue, currency)} />
        </p>
        {change !== null && (
          <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm">
            <span
              className={classNames(
                "inline-flex items-center gap-1 font-numeric",
                TONE_TEXT[trend],
              )}
            >
              <TrendIcon trend={trend} size={14} />
              {money(change.endValue - change.startValue, currency)} ·{" "}
              {formatPercent(change.simpleReturn, 2)}
            </span>
            <span className="text-text-muted">
              {change.isSinceStart
                ? `depuis l'ouverture, le ${formatDate(change.startDay)}`
                : "aujourd'hui"}
            </span>
          </p>
        )}
      </div>
      <PositionCurve active={active} />
      <ExposureBar active={active} />
      <dl className="-mx-5 mt-auto -mb-3 grid grid-cols-3 gap-px overflow-hidden rounded-b-card border-t border-border bg-border">
        {/* Chaque montant dit sa devise : dans son libellé, ou à côté d'un montant court (VaR) */}
        {[
          { label: `Liquidités · ${currency}`, value: active.cash, unit: "" },
          { label: `Capital · ${currency}`, value: active.initialCapital, unit: "" },
          {
            label: "Risque 1 jour",
            value: active.valueAtRisk === null ? null : active.valueAtRisk.amount,
            unit: currency,
            title: "VaR 95 % : la perte dépassée au plus un jour sur vingt",
            light: <PositionRiskLight portfolioId={active.portfolio.id} />,
          },
        ].map((cell) => (
          <div key={cell.label} className="min-w-0 bg-surface-2 px-3 py-1.5">
            <dt
              className="truncate text-xs text-text-muted"
              {...("title" in cell ? { title: cell.title } : {})}
            >
              {cell.label}
            </dt>
            {/* Le feu sur la ligne du montant : la zone garde sa hauteur (EXT-243) */}
            <dd className="flex flex-wrap items-center justify-between gap-x-2 font-numeric text-sm whitespace-nowrap text-text">
              <span>
                {cell.value === null ? "—" : formatNumber(cell.value)}
                {cell.value !== null && cell.unit !== "" && (
                  <span className="ml-1 font-sans text-xs text-text-muted">{cell.unit}</span>
                )}
              </span>
              {"light" in cell && cell.light}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}
