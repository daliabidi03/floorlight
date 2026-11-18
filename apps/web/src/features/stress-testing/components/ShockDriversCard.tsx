import type {
  BankExplanationResponse,
  ContributionResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { ChartCard } from "@/shared/ui/ChartCard";
import { DivergingBars } from "@/shared/ui/charts/DivergingBars";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";

import { contributionBars, pointsText, shareOfFallText } from "../utils/stress-questions";
import { TermBubble } from "./TermBubble";

/** XAI-ST-02, ST-MDL-02 : la part de chaque choc dans la baisse de la solvabilité. */
export function ShockDriversCard({ bank }: { bank: BankExplanationResponse }) {
  return (
    <ChartCard
      title="Quels chocs ont le plus fait monter le risque ?"
      actions={
        <span className="flex items-center gap-2">
          <TermBubble code="SHAPLEY" label="Shapley" />
          <DataBadge kind="simulated" />
        </span>
      }
      subtitle={`${bank.bankName} : effet de chaque choc sur la solvabilité, en points, et sa part de la baisse.`}
      takeaway={bank.driversAnswer}
      dataTable={
        <DataTable<ContributionResponse>
          caption={`Effet de chaque choc : ${bank.bankName}`}
          rows={bank.contributions}
          getRowId={(item) => item.code}
          emptyState={null}
          columns={[
            { key: "shock", header: "Choc", render: (item) => item.label },
            {
              key: "points",
              header: "Effet",
              isNumeric: true,
              render: (item) => pointsText(item.points),
            },
            {
              key: "share",
              header: "Part de la baisse",
              isNumeric: true,
              // Shapley : la part de la baisse de solvabilité qu'explique ce choc (EXT-170)
              render: (item) => shareOfFallText(item.shareOfFall) ?? "—",
            },
          ]}
        />
      }
    >
      <DivergingBars
        label={`Effet de chaque choc : ${bank.bankName}`}
        bars={contributionBars(bank.contributions)}
      />
    </ChartCard>
  );
}
