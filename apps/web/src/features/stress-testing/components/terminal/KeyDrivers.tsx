import { ArrowRight, BrainCircuit, Info } from "lucide-react";

import { formatRate } from "@/shared/i18n/format";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useStressExplanations } from "../../hooks/useStressExplanations";
import { pointsText } from "../../utils/stress-questions";
import { keyDrivers } from "../../utils/terminal";

/** L'ancre de l'espace « Explainable AI & vulnérabilité », sous la ligne de flottaison. */
export const XAI_ANCHOR = "explainable-ai";

/**
 * « Questions clés (XAI) » (EXT-222) : les trois chocs qui font le plus baisser la solvabilité de la
 * banque lue, d'après les valeurs de Shapley exactes du moteur, en points et en part de la baisse.
 * « Voir plus » mène à l'espace XAI. Une aide à la décision, jamais un conseil.
 */
export function KeyDrivers({ runId, bankCode }: { runId: string; bankCode: string }) {
  const { explanations, problem, retry } = useStressExplanations(runId);
  const bank = explanations?.banks.find((item) => item.bankCode === bankCode);
  const { drivers } = bank === undefined ? { drivers: [] } : keyDrivers(bank.contributions);
  const largest = Math.max(0.0001, ...drivers.map((driver) => Math.abs(driver.points)));
  return (
    <Card
      headingLevel={2}
      title="Questions clés (XAI)"
      icon={<BrainCircuit size={18} />}
      iconTone="ai"
      className="h-full"
      description="Les valeurs de Shapley exactes : le calcul rejoue le scénario pour chaque combinaison de chocs, et la somme des contributions redonne la baisse de solvabilité."
      actions={
        <a
          href={`#${XAI_ANCHOR}`}
          className="inline-flex items-center gap-1 text-sm text-ai-text underline underline-offset-4"
        >
          Voir plus
          <ArrowRight size={14} aria-hidden="true" />
        </a>
      }
    >
      <div className="flex flex-col gap-4">
        {problem !== null && <ErrorState message={problem.detail} onRetry={retry} />}
        {explanations === null && problem === null && <Skeleton className="h-28 w-full" />}
        {bank !== undefined && drivers.length === 0 && (
          <p className="text-sm text-text-muted">Aucun choc à expliquer dans ce scénario.</p>
        )}
        {drivers.length > 0 && (
          <ul aria-label="Les trois chocs qui pèsent le plus" className="flex flex-col gap-3">
            {drivers.map((driver) => (
              <li
                key={driver.code}
                className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm"
              >
                <span className="truncate text-text" title={driver.label}>
                  {driver.label}
                </span>
                <span aria-hidden="true" className="h-2 rounded-full bg-surface-2">
                  <span
                    className="block h-2 rounded-full bg-ai"
                    style={{ width: `${String((Math.abs(driver.points) / largest) * 100)}%` }}
                  />
                </span>
                <span className="text-right font-numeric text-text">
                  {pointsText(driver.points)}
                  {/* Un vrai séparateur, lu aussi : plus de « -0,8 pts100 % » (EXT-242) */}
                  {driver.shareOfFall !== null && (
                    <span className="text-text-muted">
                      {" · "}
                      {/* Le moteur donne la part de 0 à 100 */}
                      {formatRate(driver.shareOfFall / 100, 0)}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="flex items-start gap-2 rounded-field border border-border px-3 py-2 text-xs text-text-muted">
          <Info size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          L'IA fournit une aide à la décision et ne constitue pas un conseil financier.
        </p>
      </div>
    </Card>
  );
}
