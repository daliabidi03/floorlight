import { RotateCcw } from "lucide-react";
import { useState } from "react";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { formatAmount } from "@/shared/i18n/currencies";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { useToastStore } from "@/shared/ui/toast-store";

import { useResetPortfolioAction } from "../hooks/usePortfolios";

/**
 * Réinitialisation d'un portefeuille (TRD-04, ADR-012 D7), après confirmation : les liquidités
 * reviennent au capital initial ; le journal garde tout l'historique et note la réinitialisation.
 */
export function ResetPortfolioModal({ portfolio }: { portfolio: PortfolioResponse }) {
  const [isOpen, setIsOpen] = useState(false);
  const reset = useResetPortfolioAction();
  const notify = useToastStore((state) => state.notify);
  const capital = formatAmount(portfolio.initialCapital, portfolio.referenceCurrency);

  return (
    <Modal
      open={isOpen}
      onOpenChange={(next) => {
        setIsOpen(next);
        reset.reset();
      }}
      title={`Réinitialiser « ${portfolio.name} » ?`}
      description={`Le portefeuille repart de ${capital} de liquidités : ses ordres en attente sont annulés et ses positions retirées sans être vendues. Le journal garde tout l'historique.`}
      trigger={
        <Button variant="danger" icon={<RotateCcw size={16} aria-hidden="true" />}>
          Réinitialiser
        </Button>
      }
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => {
              setIsOpen(false);
            }}
          >
            Annuler
          </Button>
          <Button
            variant="danger"
            disabled={reset.isPending}
            onClick={() => {
              reset.mutate(
                { portfolioId: portfolio.id },
                {
                  onSuccess: () => {
                    notify({
                      tone: "success",
                      title: "Portefeuille réinitialisé",
                      description: `${portfolio.name} repart de ${capital}.`,
                    });
                    setIsOpen(false);
                  },
                },
              );
            }}
          >
            Oui, réinitialiser
          </Button>
        </>
      }
    >
      {reset.isError ? <ProblemNotice problem={toProblem(reset.error)} /> : undefined}
    </Modal>
  );
}
