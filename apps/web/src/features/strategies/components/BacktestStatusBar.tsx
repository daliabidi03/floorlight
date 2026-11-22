import type { ReactNode } from "react";

import { formatDate, formatDateTime, formatDuration, formatNumber } from "@/shared/i18n/format";
import type { BacktestResponse } from "@/shared/lib/api/generated/market-engine";
import { CardHint } from "@/shared/ui/CardHint";
import { DataBadge } from "@/shared/ui/DataBadge";
import { TermLabel } from "@/shared/ui/TermLabel";

import { useBacktestJobDuration } from "../hooks/useBacktestJobDuration";

const SECONDS_PER_MINUTE = 60;

/** Quelques secondes en général : au dixième sous la minute, puis en minutes. */
function durationText(seconds: number): string {
  return seconds < SECONDS_PER_MINUTE ? `${formatNumber(seconds, 1)} s` : formatDuration(seconds);
}

function StatusItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <dt className="text-text-muted">{label}</dt>
      <dd className="flex min-w-0 flex-wrap items-center gap-1.5 text-text">{children}</dd>
    </div>
  );
}

/**
 * La barre d'état d'un backtest (EXT-232) : ce qui a été rejoué et comment, avec les vraies
 * valeurs : instrument, période, séances, durée du calcul (lue sur son job), date, données et leur
 * licence (derrière ⓘ), modèle d'exécution, garde contre le biais d'anticipation.
 */
export function BacktestStatusBar({ backtest }: { backtest: BacktestResponse }) {
  const seconds = useBacktestJobDuration(backtest.jobId);
  const tradingDays = backtest.strategies[0]?.metrics.tradingDays;
  const licences = backtest.sources
    .map((source) => `${source.name} — ${source.licence}`)
    .join(" · ");
  return (
    <dl
      aria-label="État du backtest"
      className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-card border border-border bg-surface-1 px-4 py-2 text-xs"
    >
      <StatusItem label="Instrument">
        <span className="font-numeric">{backtest.symbol}</span>
      </StatusItem>
      <StatusItem label="Période">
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
      <StatusItem label="Données">
        <DataBadge kind={backtest.isSynthetic ? "synthetic" : "historical"} />
        {backtest.sources.map((source) => source.name).join(", ")}
        <CardHint title="Source et licence" text={licences} />
      </StatusItem>
      <StatusItem label="Moteur">
        <span className="font-numeric">
          exécution {backtest.executionModelVersion} · paramètres v
          {backtest.executionParametersVersion}
        </span>
      </StatusItem>
      <div className="flex items-center">
        <dt className="sr-only">Garde</dt>
        <dd className="text-text-muted">
          Sans <TermLabel label="biais d'anticipation" code="look-ahead-bias" />
        </dd>
      </div>
    </dl>
  );
}
