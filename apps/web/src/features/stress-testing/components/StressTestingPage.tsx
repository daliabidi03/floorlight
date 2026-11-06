import { useSearchParams } from "react-router";

import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useBanks } from "../hooks/useBanks";
import { useStressRun, useStressRuns, useStressScenarios } from "../hooks/useStressTests";
import { BankPanelTable } from "./BankPanelTable";
import { StressRunResult } from "./StressRunResult";
import { StressTestForm } from "./StressTestForm";

const CONVENTIONAL = "CONVENTIONAL";
const ISLAMIC = "ISLAMIC";

/**
 * Stress testing bancaire (ST-00) : le panel de banques. Deux profils viennent de la BCT ; les six
 * autres banques sont fictives, pour comparer des profils sans juger une banque réelle (ADR-003).
 */
export function StressTestingPage() {
  const { banks, problem, retry } = useBanks();
  const { scenarios } = useStressScenarios();
  const { runs } = useStressRuns();
  const [params] = useSearchParams();
  const chosen = params.get("run") ?? runs?.[0]?.id ?? null;
  const { run } = useStressRun(chosen);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Cette banque résiste-t-elle au scénario ?"
        description="Les banques du panel, à fin 2024, d'après la Banque centrale de Tunisie."
      />
      {banks !== null && scenarios !== null && (
        <StressTestForm banks={banks} scenarios={scenarios} />
      )}
      {run !== null && <StressRunResult key={run.id} run={run} />}
      {banks !== null && (
        <>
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
        </>
      )}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {banks === null && problem === null && <Skeleton className="h-96 w-full" />}
    </div>
  );
}
