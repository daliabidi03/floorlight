import { BookOpen } from "lucide-react";
import { useState } from "react";

import { formatPlainNumber, formatRate } from "@/shared/i18n/format";
import { Button } from "@/shared/ui/Button";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Modal } from "@/shared/ui/Modal";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TermLabel } from "@/shared/ui/TermLabel";
import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";

import { useTradingGuide } from "../hooks/useTradingGuide";

/**
 * « Comment trader ici » (EXT-74) : le chemin d'un ordre en cinq étapes, les questions qu'on se
 * pose devant le ticket, et les coûts en vigueur par classe d'actif, lus dans market-engine.
 */
export function TradingGuideModal() {
  const [isOpen, setIsOpen] = useState(false);
  const { guide, isLoading, problem, retry } = useTradingGuide({ isEnabled: isOpen });
  return (
    <Modal
      open={isOpen}
      onOpenChange={setIsOpen}
      isWide
      title="Comment trader ici"
      description="Le chemin d'un ordre, ce qu'il coûte et pourquoi, en argent virtuel."
      trigger={
        <Button variant="ghost" size="sm" icon={<BookOpen size={16} aria-hidden="true" />}>
          Comment trader ici
        </Button>
      }
    >
      {isLoading && <Skeleton className="h-80 w-full" />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {guide !== null && (
        <div className="flex flex-col gap-6">
          <ol className="flex flex-col gap-3">
            {guide.steps.map((step, index) => (
              <li key={step.title} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border font-numeric text-sm text-text-muted"
                >
                  {index + 1}
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="font-medium text-text">{step.title}</span>
                  <span className="text-sm text-text-muted">{step.text}</span>
                </span>
              </li>
            ))}
          </ol>
          <dl className="grid gap-4 sm:grid-cols-2">
            {guide.answers.map((item) => (
              <div key={item.question} className="flex flex-col gap-1">
                <dt className="font-medium text-text">{item.question}</dt>
                <dd className="text-sm text-text-muted">{item.answer}</dd>
              </div>
            ))}
          </dl>
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[30rem] text-sm">
              <caption className="mb-2 text-left font-medium text-text">
                Les coûts en vigueur, ceux qui exécuteront votre ordre
              </caption>
              <thead>
                <tr className="border-b border-border text-left text-text-muted">
                  <th scope="col" className="py-2 font-medium">
                    Classe d'actif
                  </th>
                  <th scope="col" className="py-2 pl-3 text-right font-medium">
                    <TermLabel label="Fourchette" code="bid-ask-spread" />
                  </th>
                  <th scope="col" className="py-2 pl-3 text-right font-medium">
                    <TermLabel label="Frais" code="brokerage-fee" />
                  </th>
                  <th scope="col" className="py-2 pl-3 text-right font-medium">
                    <TermLabel label="Glissement (k)" code="slippage" />
                  </th>
                  <th scope="col" className="py-2 pl-3 text-right font-medium">
                    Volume par passage
                  </th>
                </tr>
              </thead>
              <tbody>
                {guide.costs.map((cost) => (
                  <tr key={cost.assetClass} className="border-b border-border last:border-0">
                    <th scope="row" className="py-2 text-left font-normal text-text">
                      {ASSET_CLASS_LABELS[cost.assetClass].plural}
                    </th>
                    <td className="py-2 pl-3 text-right font-numeric">
                      {formatPlainNumber(cost.spreadBps)} pb
                    </td>
                    <td className="py-2 pl-3 text-right font-numeric">
                      {formatPlainNumber(cost.commissionBps)} pb
                    </td>
                    <td className="py-2 pl-3 text-right font-numeric">
                      {formatPlainNumber(cost.impactCoefficient)}
                    </td>
                    <td className="py-2 pl-3 text-right font-numeric">
                      {formatRate(cost.maxParticipation, 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-text-muted">
            1 pb (point de base) = 0,01 %. Réglages de l'administrateur, ordres de grandeur
            pédagogiques ; ils valent pour l'estimation comme pour l'exécution.
          </p>
        </div>
      )}
    </Modal>
  );
}
