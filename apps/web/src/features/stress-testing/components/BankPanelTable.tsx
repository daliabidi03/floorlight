import { formatNumber } from "@/shared/i18n/format";
import type { BankSummaryResponse } from "@/shared/lib/api/generated/risk-lab";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { indicatorText, originKind } from "../utils/bank-format";
import { BankDetailModal } from "./BankDetailModal";

/** Les banques d'un type, avec leurs indicateurs de départ (ST-MDL-01). */
export function BankPanelTable({
  caption,
  banks,
  badLoansHeading,
}: {
  caption: string;
  banks: BankSummaryResponse[];
  badLoansHeading: string;
}) {
  return (
    <DataTable<BankSummaryResponse>
      caption={caption}
      rows={banks}
      getRowId={(bank) => bank.code}
      hasCardsOnPhone
      emptyState={<EmptyState title="Aucune banque" isCompact description="Le panel est vide." />}
      columns={[
        { key: "name", header: "Banque", render: (bank) => <BankDetailModal bank={bank} /> },
        {
          key: "origin",
          header: "Données",
          render: (bank) => <DataBadge kind={originKind(bank.origin)} />,
        },
        {
          key: "assets",
          header: "Total actif (MDT)",
          isNumeric: true,
          render: (bank) => formatNumber(bank.totalAssets, 0),
        },
        {
          key: "solvency",
          header: "Solvabilité",
          glossaryCode: "solvency-ratio",
          isNumeric: true,
          render: (bank) => indicatorText(bank.indicators, "SOLVENCY_RATIO"),
        },
        {
          key: "badLoans",
          header: badLoansHeading,
          glossaryCode: "npl-ratio",
          isNumeric: true,
          render: (bank) => indicatorText(bank.indicators, "NPL_RATIO"),
        },
        {
          key: "cost",
          header: "Coût du risque",
          glossaryCode: "cost-of-risk",
          isNumeric: true,
          render: (bank) => indicatorText(bank.indicators, "COST_OF_RISK"),
        },
        {
          key: "roe",
          header: "ROE",
          isNumeric: true,
          render: (bank) => indicatorText(bank.indicators, "ROE"),
        },
      ]}
    />
  );
}
