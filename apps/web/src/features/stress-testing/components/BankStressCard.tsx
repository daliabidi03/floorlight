import { formatNumber, formatRate } from "@/shared/i18n/format";
import type {
  BankResultResponse,
  IndicatorPathResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { millionsIn, originKind } from "../utils/bank-format";
import { bankTakeaway } from "../utils/stress-text";
import { IndicatorLabel } from "./IndicatorLabel";
import { ZoneMark } from "./ZoneMark";

const RATE_DIGITS = 1;

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-text-muted">{label}</dt>
      <dd className="font-numeric text-text">{value}</dd>
    </div>
  );
}

/** Une banque sous un scénario : avant, après, pertes, zones (ST-RES-04, ST-MDL-03 à 05). */
export function BankStressCard({
  bank,
  baseYear,
  years,
}: {
  bank: BankResultResponse;
  /** Les bilans de départ et les années du scénario, donnés par l'API (EXT-70). */
  baseYear: number;
  years: readonly number[];
}) {
  return (
    <Card
      title={bank.bankName}
      actions={
        <span className="flex items-center gap-3">
          <DataBadge kind={originKind(bank.origin)} />
          <DataBadge kind="simulated" />
          <ZoneMark zone={bank.worstZone} />
        </span>
      }
    >
      <div className="flex flex-col gap-4">
        <TakeawayLine>{bankTakeaway(bank)}</TakeawayLine>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-3 xl:grid-cols-6">
          <Fact
            label="Score de résilience"
            value={`${formatNumber(bank.resilienceScore, 0)} / 100`}
          />
          <Fact label="Pertes de crédit" value={millionsIn(bank.creditLosses, bank.currency)} />
          <Fact label="Pertes de marché" value={millionsIn(bank.marketLosses, bank.currency)} />
          <Fact label="Baisse de revenus" value={millionsIn(bank.revenueLosses, bank.currency)} />
          <Fact
            label="Impact sur les fonds propres"
            value={millionsIn(bank.equityImpact, bank.currency)}
          />
          <Fact label="Besoin en capital" value={millionsIn(bank.capitalNeed, bank.currency)} />
        </dl>
        {bank.absorbedByDepositors > 0 && (
          <p className="text-sm text-text-muted">
            Les titulaires de dépôts participatifs absorbent{" "}
            {millionsIn(bank.absorbedByDepositors, bank.currency)} de pertes.
          </p>
        )}
        <DataTable<IndicatorPathResponse>
          caption={`Avant et après le scénario : ${bank.bankName}`}
          rows={bank.indicators}
          getRowId={(line) => line.code}
          emptyState={null}
          hasCardsOnPhone
          columns={[
            {
              key: "label",
              header: "Indicateur",
              render: (line) => <IndicatorLabel line={line} lastYear={years.at(-1)} />,
            },
            {
              key: "start",
              header: String(baseYear),
              isNumeric: true,
              render: (line) => formatRate(line.start, RATE_DIGITS),
            },
            ...years.map((year, index) => ({
              key: `year-${String(year)}`,
              header: String(year),
              isNumeric: true,
              render: (line: IndicatorPathResponse) =>
                formatRate(line.values[index] ?? 0, RATE_DIGITS),
            })),
            {
              key: "zone",
              header: "Zone finale",
              render: (line) => {
                const last = line.zones.at(-1);
                return last === undefined ? "" : <ZoneMark zone={last} />;
              },
            },
          ]}
        />
      </div>
    </Card>
  );
}
