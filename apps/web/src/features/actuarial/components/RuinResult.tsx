import { formatDateTime, formatNumber, formatRate } from "@/shared/i18n/format";
import type {
  HistogramBarResponse,
  RuinStudyResponse,
  SurplusYearResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { Card } from "@/shared/ui/Card";
import { ChartCard } from "@/shared/ui/ChartCard";
import { ColumnChart } from "@/shared/ui/charts/ColumnChart";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";

import { moneyOf } from "../utils/product-text";
import { ruinTakeaway } from "../utils/study-text";

const RATE_DIGITS = 2;
const THOUSAND = 1_000;
const PERCENT = 100;

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-text-muted">{label}</dt>
      <dd className="font-numeric text-text">{value}</dd>
    </div>
  );
}

/** Une simulation : la ruine, la charge de sinistres, le capital année par année (ACT-00). */
export function RuinResult({ study }: { study: RuinStudyResponse }) {
  const { result, assumptions, currency } = study;
  return (
    <div className="flex flex-col gap-6">
      <Card
        title={`Probabilité de ruine : ${formatRate(result.ruinProbability, RATE_DIGITS)}`}
        description={`Entre ${formatRate(result.ruinLow, RATE_DIGITS)} et ${formatRate(result.ruinHigh, RATE_DIGITS)} à 95 %, sur ${formatNumber(assumptions.simulations, 0)} simulations. ${study.productName}, calculé le ${formatDateTime(study.createdAt)}.`}
        actions={<DataBadge kind="simulated" />}
      >
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-4">
          <Fact label="Primes nettes par an" value={moneyOf(result.netPremium, currency)} />
          <Fact label="Sinistres attendus" value={moneyOf(result.expectedClaims, currency)} />
          <Fact label="Sinistres simulés" value={moneyOf(result.meanClaims, currency)} />
          <Fact label="Année à 99,5 %" value={moneyOf(result.claimsTail, currency)} />
        </dl>
      </Card>
      <ChartCard
        title="Quelle charge de sinistres sur une année ?"
        subtitle={`Part des années simulées par niveau de charge, en milliers de ${currency}. La dernière barre réunit tout ce qui dépasse.`}
        takeaway={ruinTakeaway(study)}
        actions={<DataBadge kind="simulated" />}
        dataTable={
          <DataTable<HistogramBarResponse>
            caption="Répartition de la charge annuelle"
            rows={result.histogram}
            getRowId={(bar) => String(bar.low)}
            emptyState={null}
            columns={[
              {
                key: "low",
                header: "De",
                isNumeric: true,
                render: (bar) => moneyOf(bar.low, currency),
              },
              {
                key: "high",
                header: "À",
                isNumeric: true,
                render: (bar) => moneyOf(bar.high, currency),
              },
              {
                key: "share",
                header: "Part des années",
                isNumeric: true,
                render: (bar) => formatRate(bar.share, 1),
              },
            ]}
          />
        }
      >
        <ColumnChart
          label="Part des années simulées par niveau de charge de sinistres"
          columns={result.histogram.map((bar, index) => ({
            key: String(index),
            axisLabel: `${formatNumber(bar.low / THOUSAND, 0)} k`,
            title:
              index === result.histogram.length - 1
                ? `Plus de ${moneyOf(bar.low, currency)}`
                : `De ${moneyOf(bar.low, currency)} à ${moneyOf(bar.high, currency)}`,
            value: bar.share * PERCENT,
          }))}
          formatValue={(value) => `${formatNumber(value, 1)} %`}
        />
      </ChartCard>
      <Card
        title="Que devient le capital ?"
        description={`Capital de départ : ${moneyOf(assumptions.capital, currency)}. Trois lectures de chaque fin d'année.`}
        actions={<DataBadge kind="simulated" />}
      >
        <DataTable<SurplusYearResponse>
          caption="Capital en fin d'année"
          rows={result.surplus}
          getRowId={(item) => String(item.year)}
          emptyState={null}
          hasCardsOnPhone
          columns={[
            { key: "year", header: "Année", render: (item) => String(item.year) },
            {
              key: "low",
              header: "Mauvais cas (5 %)",
              isNumeric: true,
              render: (item) => moneyOf(item.low, currency),
            },
            {
              key: "median",
              header: "Médiane",
              isNumeric: true,
              render: (item) => moneyOf(item.median, currency),
            },
            {
              key: "high",
              header: "Bon cas (95 %)",
              isNumeric: true,
              render: (item) => moneyOf(item.high, currency),
            },
          ]}
        />
      </Card>
      <p className="text-sm text-text-muted">{study.method}</p>
    </div>
  );
}
