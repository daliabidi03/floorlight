import { formatRate } from "@/shared/i18n/format";
import type {
  BankExplanationResponse,
  ChannelLossResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { ChartCard } from "@/shared/ui/ChartCard";
import { HorizontalBars } from "@/shared/ui/charts/HorizontalBars";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";

import { millionsOfDinars } from "../utils/bank-format";

const SHARE_DIGITS = 1;

/** XAI-ST-04 : où partent les pertes, et l'indicateur de la banque qui porte chaque canal. */
export function LossChannelsCard({ bank }: { bank: BankExplanationResponse }) {
  return (
    <ChartCard
      title="Quels indicateurs pèsent le plus sur les pertes ?"
      actions={<DataBadge kind="simulated" />}
      subtitle={`${bank.bankName} : pertes cumulées par canal, en millions de dinars.`}
      takeaway={bank.channelsAnswer}
      dataTable={
        <DataTable<ChannelLossResponse>
          caption={`Pertes par canal : ${bank.bankName}`}
          rows={bank.channels}
          getRowId={(item) => item.code}
          emptyState={null}
          hasCardsOnPhone
          columns={[
            { key: "channel", header: "Canal", render: (item) => item.label },
            {
              key: "amount",
              header: "Perte",
              isNumeric: true,
              render: (item) => millionsOfDinars(item.amount),
            },
            {
              key: "share",
              header: "Part",
              isNumeric: true,
              render: (item) => formatRate(item.share, SHARE_DIGITS),
            },
            {
              key: "indicator",
              header: "Indicateur en cause",
              isSentence: true,
              render: (item) => <span className="text-sm">{item.indicator}</span>,
            },
          ]}
        />
      }
    >
      <HorizontalBars
        label={`Pertes par canal : ${bank.bankName}`}
        bars={bank.channels.map((item) => ({
          key: item.code,
          label: item.label,
          value: item.amount,
          valueText: millionsOfDinars(item.amount),
        }))}
      />
    </ChartCard>
  );
}
