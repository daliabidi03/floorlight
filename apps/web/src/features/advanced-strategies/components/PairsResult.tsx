import { SourcesLine } from "@/features/markets/components/SourcesLine";
import { MetricsComparisonTable } from "@/features/strategies/components/MetricsComparisonTable";
import { axisAmount, axisMonth, money } from "@/features/strategies/utils/backtest-format";
import {
  formatDate,
  formatDayWithWeekday,
  formatNumber,
  formatPercent,
} from "@/shared/i18n/format";
import type {
  PairsBacktestResponse,
  PairTradeResponse,
} from "@/shared/lib/api/generated/market-engine";
import { csvDecimal } from "@/shared/lib/csv";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { ChartCard } from "@/shared/ui/ChartCard";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { KpiCard } from "@/shared/ui/KpiCard";
import { Notice } from "@/shared/ui/Notice";
import { TermLabel } from "@/shared/ui/TermLabel";

import {
  PAIR_REASON_LABELS,
  pairsTakeaway,
  pairTradeText,
  thresholdText,
} from "../utils/pairs-text";

const ASSUMPTIONS = [
  "Décision à la clôture avec l'écart réduit du jour, exécution à l'ouverture suivante, jambe par jambe, par le modèle d'exécution du trading manuel.",
  "À l'ouverture d'une position : la moitié de la valeur du portefeuille sur A, bêta fois ce montant sur B, en lots entiers.",
  "Ventes à découvert permises, sans dépôt de garantie ni coût d'emprunt des titres.",
  "Ni dividendes, ni intérêts sur les liquidités ; une position encore ouverte reste valorisée au dernier cours.",
  "Aucun test de cointégration : le modèle suppose que l'écart revient à sa moyenne, ce que la période de trading confirme ou non.",
];

/**
 * Résultat d'un backtest de paires : la paire contre l'achat-conservation des deux, l'écart réduit
 * et ses seuils, les mesures, chaque exécution, et le modèle estimé pendant la formation.
 */
export function PairsResult({ backtest }: { backtest: PairsBacktestResponse }) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const [pairs, reference] = backtest.strategies;
  if (pairs === undefined || reference === undefined) {
    return null;
  }
  const currency = backtest.currency;
  const days = pairs.equity.map((point) => point.day);
  const { entryZ, exitZ, stopZ } = backtest.rules;
  const constant = (value: number) => days.map(() => value);
  return (
    <div className="flex flex-col gap-6">
      {backtest.isSynthetic && (
        <Notice tone="warning" title="Historique synthétique">
          Au moins une séance est synthétique : tiré pour chaque instrument indépendamment des
          autres, cet historique n&apos;a aucun lien entre les deux cours, et la paire n&apos;y
          apprend rien de réel.
        </Notice>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Trading de paires"
          glossaryCode="pairs-trading"
          value={formatPercent(pairs.metrics.totalReturn)}
        />
        <KpiCard
          label="Achat-conservation des deux"
          glossaryCode="buy-and-hold"
          value={formatPercent(reference.metrics.totalReturn)}
        />
        <KpiCard label="Bêta de la paire" value={formatNumber(backtest.model.beta, 2)} />
        <KpiCard label="Exécutions de la paire" value={formatNumber(pairs.metrics.tradeCount, 0)} />
      </div>
      <ChartCard
        title="Valeur du portefeuille : la paire contre l'achat-conservation"
        subtitle={`En ${currency}, à la clôture de chaque séance, du ${formatDate(backtest.firstDay)} au ${formatDate(backtest.lastDay)}, frais compris`}
        takeaway={pairsTakeaway(backtest)}
        dataTable={
          <DataTable
            caption="Valeur de chaque portefeuille, séance par séance"
            rows={pairs.equity.map((point, index) => ({
              day: point.day,
              pairs: point.value,
              reference: reference.equity[index]?.value ?? "",
            }))}
            getRowId={(row) => row.day}
            csvFileName={`paires-${backtest.symbolA}-${backtest.symbolB}-courbes.csv`}
            emptyState={<EmptyState title="Aucune séance" description="La période est vide." />}
            columns={[
              {
                key: "day",
                header: "Séance",
                render: (row) => formatDate(row.day),
                sortValue: (row) => row.day,
                csvValue: (row) => row.day,
              },
              {
                key: "pairs",
                header: pairs.name,
                isNumeric: true,
                render: (row) => money(row.pairs, currency),
                sortValue: (row) => Number(row.pairs),
                csvValue: (row) => csvDecimal(row.pairs),
              },
              {
                key: "reference",
                header: reference.name,
                isNumeric: true,
                render: (row) => money(row.reference, currency),
                sortValue: (row) => Number(row.reference),
                csvValue: (row) => csvDecimal(row.reference),
              },
            ]}
          />
        }
      >
        <LineChart
          label="Valeur de la paire et de l'achat-conservation"
          dates={days}
          series={[pairs, reference].map((strategy) => ({
            key: strategy.key,
            label: strategy.name,
            values: strategy.equity.map((point) => Number(point.value)),
          }))}
          formatValue={(value) => money(value, currency)}
          formatAxisValue={axisAmount}
          formatAxisDate={axisMonth}
          formatDate={formatDayWithWeekday}
        />
      </ChartCard>
      <ChartCard
        title="L'écart réduit et ses seuils"
        subtitle={`Écart réduit z à la clôture ; entrée au-delà de ${thresholdText(entryZ)}, sortie en deçà de ${thresholdText(exitZ)}, arrêt au-delà de ${thresholdText(stopZ)}`}
        takeaway={`Au-dessus de +${formatNumber(entryZ, 1)}, ${backtest.nameA} est cher face à ${backtest.nameB} : la paire le vend et achète ${backtest.nameB} ; au-dessous de −${formatNumber(entryZ, 1)}, l'inverse.`}
        dataTable={
          <DataTable
            caption="Écart réduit de chaque séance"
            rows={backtest.zScores}
            getRowId={(point) => point.day}
            csvFileName={`paires-${backtest.symbolA}-${backtest.symbolB}-ecart.csv`}
            emptyState={<EmptyState title="Aucune séance" description="La période est vide." />}
            columns={[
              {
                key: "day",
                header: "Séance",
                render: (point) => formatDate(point.day),
                sortValue: (point) => point.day,
                csvValue: (point) => point.day,
              },
              {
                key: "value",
                header: "Écart réduit",
                isNumeric: true,
                render: (point) => formatNumber(point.value, 2),
                sortValue: (point) => point.value,
                csvValue: (point) => csvDecimal(point.value),
              },
            ]}
          />
        }
      >
        <LineChart
          label="Écart réduit de la paire et ses seuils"
          dates={days}
          series={[
            {
              key: "z",
              label: "Écart réduit",
              values: backtest.zScores.map((point) => point.value),
            },
            {
              key: "entry-high",
              label: `Entrée +${formatNumber(entryZ, 1)}`,
              values: constant(entryZ),
            },
            {
              key: "entry-low",
              label: `Entrée −${formatNumber(entryZ, 1)}`,
              values: constant(-entryZ),
            },
            {
              key: "stop-high",
              label: `Arrêt +${formatNumber(stopZ, 1)}`,
              values: constant(stopZ),
            },
            {
              key: "stop-low",
              label: `Arrêt −${formatNumber(stopZ, 1)}`,
              values: constant(-stopZ),
            },
          ]}
          formatValue={(value) => formatNumber(value, 2)}
          formatAxisValue={(value) => formatNumber(value, 1)}
          formatAxisDate={axisMonth}
          formatDate={formatDayWithWeekday}
        />
      </ChartCard>
      <Card title="Mesures" headingLevel={3}>
        <MetricsComparisonTable
          caption="Mesures de la paire et de l'achat-conservation"
          columns={[pairs, reference].map((strategy) => ({
            key: strategy.key,
            header: strategy.name,
            metrics: strategy.metrics,
            currency,
          }))}
          csvFileName={`paires-${backtest.symbolA}-${backtest.symbolB}-mesures.csv`}
          areAmountsComparable
        />
      </Card>
      <Card title="Exécutions de la paire" headingLevel={3}>
        <DataTable
          caption="Chaque exécution de la paire, jambe par jambe"
          rows={pairs.trades}
          getRowId={(trade: PairTradeResponse) =>
            `${trade.day}-${trade.leg}-${trade.side}-${trade.quantity}`
          }
          csvFileName={`paires-${backtest.symbolA}-${backtest.symbolB}-executions.csv`}
          emptyState={
            <EmptyState
              title="Aucune exécution"
              description="L'écart réduit n'a jamais atteint le seuil d'entrée sur la période."
            />
          }
          columns={[
            {
              key: "day",
              header: "Séance",
              render: (trade: PairTradeResponse) => formatDate(trade.day),
              sortValue: (trade: PairTradeResponse) => trade.day,
              csvValue: (trade: PairTradeResponse) => trade.day,
            },
            {
              key: "order",
              header: "Ordre",
              render: (trade: PairTradeResponse) => pairTradeText(trade),
              sortValue: (trade: PairTradeResponse) => pairTradeText(trade),
              csvValue: (trade: PairTradeResponse) => pairTradeText(trade),
            },
            {
              key: "reason",
              header: "Raison",
              render: (trade: PairTradeResponse) => PAIR_REASON_LABELS[trade.reason],
              sortValue: (trade: PairTradeResponse) => trade.reason,
              csvValue: (trade: PairTradeResponse) => PAIR_REASON_LABELS[trade.reason],
            },
            {
              key: "price",
              header: "Prix",
              isNumeric: true,
              render: (trade: PairTradeResponse) => money(trade.price, currency),
              sortValue: (trade: PairTradeResponse) => Number(trade.price),
              csvValue: (trade: PairTradeResponse) => csvDecimal(trade.price),
            },
            {
              key: "commission",
              header: "Frais",
              isNumeric: true,
              render: (trade: PairTradeResponse) => money(trade.commission, currency),
              sortValue: (trade: PairTradeResponse) => Number(trade.commission),
              csvValue: (trade: PairTradeResponse) => csvDecimal(trade.commission),
            },
          ]}
        />
      </Card>
      <Card title="Le modèle de la paire" headingLevel={3}>
        <div className="flex flex-col gap-2 text-sm">
          <p>
            <TermLabel label="Période de formation" code="formation-period" /> : du{" "}
            {formatDate(backtest.formationFirstDay)} au {formatDate(backtest.firstDay)} (
            {formatNumber(backtest.rules.formationDays, 0)} séances). Moindres carrés de ln{" "}
            {backtest.nameA} sur ln {backtest.nameB} : bêta = {formatNumber(backtest.model.beta, 3)}
            ; écart ln A − bêta ln B de moyenne {formatNumber(backtest.model.spreadMean, 4)} et
            d&apos;écart-type {formatNumber(backtest.model.spreadStd, 4)} ; corrélation des
            rendements journaliers {formatNumber(backtest.model.returnsCorrelation, 2)}.
          </p>
          <p>
            <TermLabel label="Écart réduit" code="z-score" /> chaque jour : (écart − moyenne) /
            écart-type, avec les seules valeurs de la formation.
          </p>
          <ul className="list-disc pl-5 text-text-muted">
            {ASSUMPTIONS.map((assumption) => (
              <li key={assumption}>{assumption}</li>
            ))}
          </ul>
        </div>
        <SourcesLine sources={backtest.sources} timezone={timezone} />
      </Card>
    </div>
  );
}
