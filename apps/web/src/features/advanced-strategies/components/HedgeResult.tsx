import { signedAmountText } from "@/features/academy/utils/diagram-text";
import { SourcesLine } from "@/features/markets/components/SourcesLine";
import {
  type CurrencyCode,
  formatDate,
  formatDayWithWeekday,
  formatMoney,
  formatNumber,
  formatRate,
} from "@/shared/i18n/format";
import type {
  HedgeCurvePointResponse,
  HedgeEvaluationResponse,
  HedgeMeasuresResponse,
} from "@/shared/lib/api/generated/market-engine";
import { csvDecimal } from "@/shared/lib/csv";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { ChartCard } from "@/shared/ui/ChartCard";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { KpiCard } from "@/shared/ui/KpiCard";
import { Notice } from "@/shared/ui/Notice";
import { TermLabel } from "@/shared/ui/TermLabel";

import { hedgeOrderText, hedgeTakeaway, hedgeUnitsText } from "../utils/hedge-text";

const UNHEDGED_LABEL = "Position seule";
const HEDGED_LABEL = "Position couverte";

function MeasuresRow({
  label,
  measures,
  currency,
}: {
  label: string;
  measures: HedgeMeasuresResponse;
  currency: CurrencyCode;
}) {
  return (
    <tr className="border-b border-border">
      <th scope="row" className="px-3 py-2 text-left font-normal">
        {label}
      </th>
      <td className="px-3 py-2 text-right font-numeric">{formatRate(measures.volatility, 1)}</td>
      <td className="px-3 py-2 text-right font-numeric">
        {signedAmountText(Number(measures.worstDay), currency)}
      </td>
      <td className="px-3 py-2 text-right font-numeric">
        {signedAmountText(Number(measures.pnl), currency)}
      </td>
    </tr>
  );
}

/**
 * Résultat d'une couverture : le ratio estimé et ce qu'il fait vendre, puis la vérification sur la
 * seconde moitié de l'année (valeurs de la position seule et couverte, mesures du risque), et la
 * méthode avec ses sources.
 */
export function HedgeResult({
  result,
  isEvaluating,
}: {
  result: HedgeEvaluationResponse;
  isEvaluating: boolean;
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const currency = result.currency as CurrencyCode;
  const money = (value: number) => formatMoney(value, currency);
  return (
    <div data-audit-content="" className="flex flex-col gap-6" aria-busy={isEvaluating}>
      {result.isSynthetic && (
        <Notice tone="warning" title="Historique synthétique : aucune corrélation à apprendre">
          L&apos;historique synthétique est tiré pour chaque instrument indépendamment des autres :
          leur corrélation y est nulle par construction, et la couverture n&apos;y apprend rien.
          Choisissez deux instruments à l&apos;historique réel (pétrole WTI et Brent, or et
          argent…).
        </Notice>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Ratio de couverture"
          glossaryCode="hedge-ratio"
          value={formatNumber(result.hedgeRatio, 2)}
        />
        <KpiCard
          label={`Couverture posée le ${formatDate(result.hedgeDay)}`}
          value={hedgeUnitsText(result)}
        />
        <KpiCard
          label="Corrélation pendant l'estimation"
          glossaryCode="correlation"
          value={formatNumber(result.correlation, 2)}
        />
        <KpiCard
          label="Variance retirée hors échantillon"
          glossaryCode="out-of-sample"
          value={formatRate(result.varianceReduction, 0)}
        />
      </div>
      <ChartCard
        title="La couverture, vérifiée sur une période qu'elle n'a pas vue"
        subtitle={`En ${result.currency}, valeur à la clôture de chaque séance, du ${formatDate(result.hedgeDay)} au ${formatDate(result.verificationLastDay)}`}
        takeaway={hedgeTakeaway(result)}
        dataTable={
          <DataTable
            caption="Valeur de la position seule et couverte, séance par séance"
            rows={result.curve}
            getRowId={(point) => point.day}
            csvFileName={`couverture-${result.exposure.symbol}-${result.hedge.symbol}.csv`}
            emptyState={<EmptyState title="Aucune séance" description="La période est vide." />}
            columns={[
              {
                key: "day",
                header: "Séance",
                render: (point: HedgeCurvePointResponse) => formatDate(point.day),
                sortValue: (point: HedgeCurvePointResponse) => point.day,
                csvValue: (point: HedgeCurvePointResponse) => point.day,
              },
              {
                key: "unhedged",
                header: UNHEDGED_LABEL,
                isNumeric: true,
                render: (point: HedgeCurvePointResponse) => money(point.unhedged),
                sortValue: (point: HedgeCurvePointResponse) => point.unhedged,
                csvValue: (point: HedgeCurvePointResponse) => csvDecimal(point.unhedged),
              },
              {
                key: "hedged",
                header: HEDGED_LABEL,
                isNumeric: true,
                render: (point: HedgeCurvePointResponse) => money(point.hedged),
                sortValue: (point: HedgeCurvePointResponse) => point.hedged,
                csvValue: (point: HedgeCurvePointResponse) => csvDecimal(point.hedged),
              },
            ]}
          />
        }
      >
        <LineChart
          label="Valeur de la position seule et couverte"
          dates={result.curve.map((point) => point.day)}
          series={[
            {
              key: "unhedged",
              label: UNHEDGED_LABEL,
              values: result.curve.map((point) => point.unhedged),
            },
            {
              key: "hedged",
              label: HEDGED_LABEL,
              values: result.curve.map((point) => point.hedged),
            },
          ]}
          formatValue={money}
          formatAxisValue={(value) => formatNumber(value, 0)}
          formatAxisDate={(day) => `${day.slice(8, 10)}/${day.slice(5, 7)}`}
          formatDate={formatDayWithWeekday}
        />
      </ChartCard>
      <Card
        title="Le risque, avec et sans couverture"
        description="Sur la période de vérification seulement."
        headingLevel={3}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] text-sm">
            <caption className="sr-only">Risque de la position seule et couverte</caption>
            <thead>
              <tr className="border-b border-border text-left text-text-muted">
                <th scope="col" className="px-3 py-2 font-medium">
                  Position
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  <TermLabel label="Volatilité annuelle" code="volatility" />
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Pire journée
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Gain ou perte
                </th>
              </tr>
            </thead>
            <tbody>
              <MeasuresRow label={UNHEDGED_LABEL} measures={result.unhedged} currency={currency} />
              <MeasuresRow label={HEDGED_LABEL} measures={result.hedged} currency={currency} />
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="Méthode" headingLevel={3}>
        <div className="flex flex-col gap-2 text-sm">
          <p>
            Estimation du {formatDate(result.estimationFirstDay)} au {formatDate(result.hedgeDay)},
            sur {formatNumber(result.returnsPerHalf, 0)} séances.
          </p>
          <p>
            Ratio de variance minimale : covariance des rendements journaliers de{" "}
            {result.exposure.name} et de {result.hedge.name}, divisée par la variance de ceux de{" "}
            {result.hedge.name}.
          </p>
          <p>
            Le {formatDate(result.hedgeDay)}, pour couvrir{" "}
            {formatMoney(result.exposureValue, currency)} de {result.exposure.name} :{" "}
            {hedgeOrderText(result, currency)}. La couverture reste telle quelle jusqu&apos;au{" "}
            {formatDate(result.verificationLastDay)}.
          </p>
          <p className="text-text-muted">
            Pendant l&apos;estimation, la couverture aurait retiré{" "}
            {formatRate(result.inSampleEffectiveness, 0)} de la variance (corrélation au carré) :
            c&apos;est le résultat hors échantillon, au-dessus, qui compte. Ni frais, ni coût
            d&apos;emprunt des titres vendus.
          </p>
          {result.isSynthetic && (
            <div>
              <DataBadge kind="synthetic" />
            </div>
          )}
        </div>
        <SourcesLine sources={result.sources} timezone={timezone} />
      </Card>
    </div>
  );
}
