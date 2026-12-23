import { useState, type ReactNode } from "react";

import type { BankSummaryResponse, StressRunResponse } from "@/shared/lib/api/generated/risk-lab";
import { QuietCardsContext } from "@/shared/lib/surface";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useStressGuide } from "../../hooks/useStressGuide";
import { StressQuestions } from "../StressQuestions";
import { BankComparison } from "./BankComparison";
import { IndicatorEvolution } from "./IndicatorEvolution";
import { KeyDrivers, XAI_ANCHOR } from "./KeyDrivers";
import { LossChannelsDonut } from "./LossChannelsDonut";
import { RunDetails } from "./RunDetails";
import { VerdictPanel } from "./VerdictPanel";

/**
 * Un stress test dans la grammaire du terminal (EXT-218 à EXT-223) : le verdict et l'évolution des
 * indicateurs, puis les pertes par canal, la comparaison des banques et les questions clés ; sous
 * la ligne de flottaison, lus à l'approche (ADR-094), l'espace XAI et les données détaillées. Une
 * seule banque lue à la fois, choisie dans le verdict ; les autres cases la suivent. En lecture
 * seule (« Stress tests publiés ») : ni publication, ni explications propres à l'auteur.
 */
export function RunView({
  run,
  banks,
  isPublished = false,
  isReadOnly = false,
  afterVerdict,
}: {
  run: StressRunResponse;
  banks: BankSummaryResponse[];
  isPublished?: boolean;
  isReadOnly?: boolean;
  /**
   * Ce qui vient juste sous le verdict et l'évolution : au terminal, la bande de configuration
   * (EXT-243, partie C : le verdict en tête après le calcul, la configuration plus bas).
   */
  afterVerdict?: ReactNode;
}) {
  const { guide, problem, retry } = useStressGuide();
  // Une vraie banque d'abord : une banque fictive reste réservée à la démonstration (EXT-181)
  const [chosenCode, setChosenCode] = useState(
    (run.banks.find((item) => item.profileNote === null) ?? run.banks[0])?.bankCode ?? "",
  );
  const bank = run.banks.find((item) => item.bankCode === chosenCode) ?? run.banks[0];
  if (bank === undefined) {
    return null;
  }
  // Le guide donne les seuils : on l'attend, sans rien pousser ensuite (Lighthouse, 19/11/2026).
  // S'il ne répond pas, le test s'affiche quand même ; seul le verdict, faute de seuils, attend
  if (guide === null && problem === null) {
    return <Skeleton className="h-96 w-full rounded-card" />;
  }
  const indicators = guide?.indicators ?? [];
  return (
    <div className="flex flex-col gap-6">
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-5" data-primary>
          {guide === null ? (
            <ErrorState
              message="Les seuils des indicateurs ne se sont pas chargés : le verdict attend."
              onRetry={retry}
            />
          ) : (
            <VerdictPanel
              run={run}
              bank={bank}
              guide={guide.indicators}
              onChooseBank={setChosenCode}
            />
          )}
        </div>
        <div className="min-w-0 xl:col-span-7">
          <IndicatorEvolution run={run} bank={bank} guide={indicators} />
        </div>
      </div>
      {afterVerdict}
      <FoldedPanel title="Comparer les banques et expliquer les pertes" mountsOnOpen>
        <div className="flex flex-col gap-6">
          <div className="grid min-w-0 grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-12">
            <div className="min-w-0 xl:col-span-3">
              <LossChannelsDonut bank={bank} />
            </div>
            <div className={isReadOnly ? "min-w-0 xl:col-span-9" : "min-w-0 xl:col-span-5"}>
              <BankComparison
                run={run}
                banks={banks}
                guide={indicators}
                highlighted={bank.bankCode}
              />
            </div>
            {!isReadOnly && (
              <div className="min-w-0 md:col-span-2 xl:col-span-4">
                <KeyDrivers runId={run.id} bankCode={bank.bankCode} />
              </div>
            )}
          </div>
          {!isReadOnly && (
            <div id={XAI_ANCHOR} className="scroll-mt-24">
              <QuietCardsContext.Provider value>
                <StressQuestions run={run} banks={banks} />
              </QuietCardsContext.Provider>
            </div>
          )}
        </div>
      </FoldedPanel>
      <FoldedPanel title="Explorer les données du stress test" mountsOnOpen>
        <RunDetails run={run} isPublished={isPublished} isReadOnly={isReadOnly} />
      </FoldedPanel>
    </div>
  );
}
