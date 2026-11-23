import type { ReactNode } from "react";

import { formatDate, formatDateTime, formatDuration, formatNumber } from "@/shared/i18n/format";
import type { BacktestResponse } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import { CardHint } from "@/shared/ui/CardHint";
import { DataBadge } from "@/shared/ui/DataBadge";
import { TermLabel } from "@/shared/ui/TermLabel";

import { useBacktestJobDuration } from "../hooks/useBacktestJobDuration";

const SECONDS_PER_MINUTE = 60;

/** Quelques secondes en général : au dixième sous la minute, puis en minutes. */
function durationText(seconds: number): string {
  return seconds < SECONDS_PER_MINUTE ? `${formatNumber(seconds, 1)} s` : formatDuration(seconds);
}

/**
 * Une information de la barre. En lignes (journal de stratégie) : une valeur courte à droite de son
 * libellé ; une valeur longue (`isLong` : période, données, moteur) sous lui (critique du 23/11).
 */
function StatusItem({
  label,
  isLong = false,
  children,
}: {
  label: string;
  isLong?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={classNames(
        "flex min-w-0 items-center gap-1.5 group-data-[stacked]:py-1.5",
        isLong
          ? "group-data-[stacked]:flex-col group-data-[stacked]:items-start group-data-[stacked]:gap-0.5"
          : "group-data-[stacked]:justify-between group-data-[stacked]:gap-3",
      )}
    >
      <dt className="shrink-0 text-text-muted">{label}</dt>
      <dd className="flex min-w-0 flex-wrap items-center gap-1.5 text-text">{children}</dd>
    </div>
  );
}

/**
 * La barre d'état d'un backtest (EXT-232) : ce qui a été rejoué et comment, avec les vraies
 * valeurs : instrument, période, séances, durée du calcul (lue sur son job), date, données et leur
 * licence (derrière ⓘ), modèle d'exécution, garde contre le biais d'anticipation.
 */
export function BacktestStatusBar({
  backtest,
  isStacked = false,
}: {
  backtest: BacktestResponse;
  /** En lignes libellé / valeur, dans le journal de stratégie (EXT-236-R2, image 1). */
  isStacked?: boolean;
}) {
  const seconds = useBacktestJobDuration(backtest.jobId);
  const tradingDays = backtest.strategies[0]?.metrics.tradingDays;
  const licences = backtest.sources
    .map((source) => `${source.name} — ${source.licence}`)
    .join(" · ");
  return (
    <dl
      aria-label="État du backtest"
      data-stacked={isStacked ? "" : undefined}
      className={
        isStacked
          ? "group flex flex-col divide-y divide-border text-sm"
          : "group flex flex-wrap items-center gap-x-5 gap-y-2 rounded-card border border-border bg-surface-1 px-4 py-2 text-xs"
      }
    >
      <StatusItem label="Instrument">
        <span className="font-numeric">{backtest.symbol}</span>
      </StatusItem>
      <StatusItem label="Période" isLong>
        du {formatDate(backtest.firstDay)} au {formatDate(backtest.lastDay)}
      </StatusItem>
      {tradingDays !== undefined && (
        <StatusItem label="Séances">
          <span className="font-numeric">{formatNumber(tradingDays, 0)}</span>
        </StatusItem>
      )}
      {seconds !== null && (
        <StatusItem label="Calcul">
          <span className="font-numeric">{durationText(seconds)}</span>
        </StatusItem>
      )}
      <StatusItem label="Calculé le">
        <span className="font-numeric">{formatDateTime(backtest.createdAt)}</span>
      </StatusItem>
      <StatusItem label="Données" isLong>
        <DataBadge kind={backtest.isSynthetic ? "synthetic" : "historical"} />
        {/* La source et sa bulle dans le même fil : la bulle ne tombe jamais seule à la ligne */}
        <span>
          {backtest.sources.map((source) => source.name).join(", ")}{" "}
          <span className="inline-block align-middle">
            <CardHint title="Source et licence" text={licences} />
          </span>
        </span>
      </StatusItem>
      <StatusItem label="Moteur" isLong>
        <span className="font-numeric">
          exécution {backtest.executionModelVersion} · paramètres v
          {backtest.executionParametersVersion}
        </span>
      </StatusItem>
      <div className="flex items-center group-data-[stacked]:py-1.5">
        <dt className="sr-only">Garde</dt>
        <dd className="text-text-muted">
          Sans <TermLabel label="biais d'anticipation" code="look-ahead-bias" />
        </dd>
      </div>
    </dl>
  );
}
