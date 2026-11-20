import type { BankSummaryResponse } from "@/shared/lib/api/generated/risk-lab";
import { Card } from "@/shared/ui/Card";

import { BankPanelTable } from "./BankPanelTable";

const CONVENTIONAL = "CONVENTIONAL";
const ISLAMIC = "ISLAMIC";

/**
 * Les banques du panel, par type (ST-BNK-01) : les deux groupes de la BCT, les banques cotées sur
 * leurs états financiers (EXT-171), et les banques islamiques fictives.
 */
export function BankPanels({ banks }: { banks: BankSummaryResponse[] }) {
  return (
    <div className="flex flex-col gap-6">
      <Card
        title="Banques conventionnelles"
        description="Elles prêtent à intérêt : un choc de taux les touche directement."
      >
        <BankPanelTable
          caption="Banques conventionnelles du panel"
          banks={banks.filter((bank) => bank.bankType === CONVENTIONAL)}
          badLoansHeading="Créances classées"
        />
      </Card>
      <Card
        title="Banques islamiques"
        description="Elles financent par Mourabaha et Ijara, et partagent les pertes avec les titulaires de dépôts participatifs."
      >
        <BankPanelTable
          caption="Banques islamiques du panel"
          banks={banks.filter((bank) => bank.bankType === ISLAMIC)}
          badLoansHeading="Non performants"
        />
      </Card>
    </div>
  );
}
