import { BookmarkPlus } from "lucide-react";
import { useState } from "react";

import { SourcesLine } from "@/features/markets/components/SourcesLine";
import { formatDate, formatDateTime, formatNumber } from "@/shared/i18n/format";
import type {
  MarketAnomalyResponse,
  MarketSignalsResponse,
} from "@/shared/lib/api/generated/ai-service";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { ExplainCard } from "@/shared/ui/ExplainCard";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";
import { TermLabel } from "@/shared/ui/TermLabel";

import { useKeepAsset } from "../hooks/useAssetAnalyses";
import { useMarketSignals } from "../hooks/useMarketSignals";
import {
  anomalyImportance,
  comparisonSentence,
  DETECTOR_LABELS,
  latestExplainedAnomaly,
} from "../utils/market-signals";
import { formatFeatureValue } from "../utils/prediction-text";
import { PriceMoveModal } from "./PriceMoveModal";
import { SignalsGuide } from "./SignalsGuide";

/** Assez de lignes pour voir les dernières alertes ; le graphique les montre toutes. */
const SHOWN_ANOMALIES = 8;
const Z_SCORE_DIGITS = 1;
const DEPTH_DIGITS = 2;

function formatDepth(value: number): string {
  return formatNumber(String(value), DEPTH_DIGITS);
}

function CurrentRegime({ signals }: { signals: MarketSignalsResponse }) {
  const { regime } = signals;
  if (regime === null) {
    return (
      <p className="text-sm text-text-muted">
        Il faut 70 séances d'historique pour dire le régime de cet instrument.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-text-muted">
        <TermLabel label="Régime de marché" code="market-regime" />
      </p>
      <p className="flex flex-wrap items-baseline gap-x-3">
        <span className="font-display text-2xl font-normal text-text">{regime.label}</span>
        <span className="text-sm text-text-muted">
          depuis le {formatDate(regime.since)}, {regime.sessions}{" "}
          {regime.sessions > 1 ? "séances" : "séance"}
        </span>
      </p>
      <p className="text-sm text-text">{regime.sentence}</p>
    </div>
  );
}

function AnomaliesTable({
  anomalies,
  symbol,
}: {
  anomalies: MarketAnomalyResponse[];
  symbol: string;
}) {
  const [opened, setOpened] = useState<MarketAnomalyResponse | null>(null);
  return (
    <>
      <DataTable<MarketAnomalyResponse>
        caption="Séances inhabituelles"
        rows={anomalies}
        emptyState={null}
        hasCardsOnPhone
        getRowId={(anomaly) => anomaly.day}
        columns={[
          { key: "day", header: "Séance", render: (anomaly) => formatDate(anomaly.day) },
          {
            key: "change",
            header: "Variation",
            glossaryCode: "price-change",
            isNumeric: true,
            render: (anomaly) => <ChangeValue ratio={anomaly.change} />,
          },
          {
            key: "zScore",
            header: "Z-score",
            glossaryCode: "z-score",
            isNumeric: true,
            render: (anomaly) =>
              anomaly.zScore === null ? "" : formatNumber(String(anomaly.zScore), Z_SCORE_DIGITS),
          },
          {
            key: "detectors",
            header: "Repérée par",
            glossaryCode: "unusual-session",
            render: (anomaly) =>
              anomaly.detectors.map((detector) => DETECTOR_LABELS[detector]).join(" et "),
          },
          { key: "sentence", header: "Pourquoi", render: (anomaly) => anomaly.sentence },
          {
            key: "context",
            header: "Autour de la séance",
            render: (anomaly) => (
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Voir ce qui s'est passé autour du ${formatDate(anomaly.day)}`}
                onClick={() => {
                  setOpened(anomaly);
                }}
              >
                Voir
              </Button>
            ),
          },
        ]}
      />
      {opened !== null && (
        <PriceMoveModal
          symbol={symbol}
          anomaly={opened}
          onClose={() => {
            setOpened(null);
          }}
        />
      )}
    </>
  );
}

/** Les signaux tels qu'affichés : sert à la fiche actif comme à « Mes analyses ». */
export function SignalsView({ signals }: { signals: MarketSignalsResponse }) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const explained = latestExplainedAnomaly(signals.anomalies);
  const { comparison } = signals;
  const isTested = comparison.testedSessions > 0;
  return (
    <div className="flex flex-col gap-4">
      <CurrentRegime signals={signals} />
      {signals.hasSyntheticDays && <DataBadge kind="synthetic" />}
      {isTested ? (
        <TakeawayLine>{comparisonSentence(comparison)}</TakeawayLine>
      ) : (
        <p className="text-sm text-text-muted">
          Il faut un peu plus d'un an d'historique pour juger les séances de cet instrument.
        </p>
      )}
      {signals.anomalies.length > 0 && (
        <>
          <AnomaliesTable
            anomalies={signals.anomalies.slice(0, SHOWN_ANOMALIES)}
            symbol={signals.symbol}
          />
          <p className="flex flex-wrap gap-x-4 text-sm text-text-muted">
            <TermLabel label="Séance inhabituelle" code="unusual-session" />
            <TermLabel label="Isolation Forest" code="isolation-forest" />
          </p>
        </>
      )}
      {isTested && signals.anomalies.length === 0 && (
        <p className="text-sm text-text-muted">
          Aucune séance inhabituelle : ni le z-score ni l'Isolation Forest n'ont rien signalé.
        </p>
      )}
      {explained !== null && (
        <ExplainCard
          title={`Pourquoi la séance du ${formatDate(explained.day)} ?`}
          sentence={explained.sentence}
          method={signals.method}
          outputLabel="Profondeur d'isolement de la séance"
          outputGlossaryCode="isolation-depth"
          baseValue={explained.baseValue ?? 0}
          output={
            (explained.baseValue ?? 0) +
            explained.contributions.reduce((sum, item) => sum + item.contribution, 0)
          }
          formatOutput={formatDepth}
          contributions={explained.contributions.map((item) => ({
            key: item.feature,
            label: item.label,
            valueText: formatFeatureValue(item.value, item.unit),
            contribution: item.contribution,
          }))}
          globalImportance={anomalyImportance(signals.anomalies)}
          checkWeights={(explained.limeWeights ?? []).map((item) => ({
            key: item.feature,
            label: item.label,
            weight: item.weight,
          }))}
          localLabel="Cette séance"
          rowGlossaryCode="model-features"
          barTone="neutral"
        />
      )}
      <SignalsGuide />
      <p className="text-sm text-text-muted">
        Calculé le {formatDateTime(signals.computedAt, timezone)} sur la dernière clôture
        {signals.lastDay === null ? "" : ` du ${formatDate(signals.lastDay)}`}.
      </p>
      <SourcesLine sources={signals.dataSources} timezone={timezone} />
      <p role="note" className="text-sm font-medium text-warning-text">
        {signals.disclaimer}
      </p>
    </div>
  );
}

/**
 * Régime et séances inhabituelles sur la fiche actif (IA-PRD-03) : le z-score, référence simple,
 * face à l'Isolation Forest, sur les mêmes séances. Les mêmes séances sont repérées sur le
 * graphique, en bougies d'un jour.
 */
export function MarketSignalsCard({ symbol }: { symbol: string }) {
  const { signals, isLoading, problem, retry } = useMarketSignals(symbol);
  const { keep, isKeeping } = useKeepAsset("MARKET_SIGNALS");
  return (
    <Card
      title="Régime de marché et séances inhabituelles"
      description="Où en est cet actif, et quelles séances sortent de l'ordinaire."
      actions={
        signals?.lastDay != null && (
          <Button
            variant="secondary"
            icon={<BookmarkPlus size={16} aria-hidden="true" />}
            disabled={isKeeping}
            onClick={() => {
              keep(symbol);
            }}
          >
            {isKeeping ? "Enregistrement…" : "Garder dans Mes analyses"}
          </Button>
        )
      }
    >
      {isLoading && <Skeleton className="h-64 w-full" />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {signals !== null &&
        (signals.lastDay === null ? (
          <EmptyState
            title="Pas encore d'historique"
            description="Les signaux apparaissent dès que cet instrument a des séances terminées."
          />
        ) : (
          <SignalsView signals={signals} />
        ))}
    </Card>
  );
}
