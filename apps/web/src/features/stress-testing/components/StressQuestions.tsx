import { BrainCircuit } from "lucide-react";
import { useState } from "react";

import type { BankSummaryResponse, StressRunResponse } from "@/shared/lib/api/generated/risk-lab";
import { CardHint } from "@/shared/ui/CardHint";
import { ErrorState } from "@/shared/ui/ErrorState";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useStressExplanations } from "../hooks/useStressExplanations";
import { referenceBank } from "../utils/stress-questions";
import { BankGapCard } from "./BankGapCard";
import { LossChannelsCard } from "./LossChannelsCard";
import { ShockDriversCard } from "./ShockDriversCard";

const CONVENTIONAL_SECTOR = "CONVENTIONAL-SECTOR";
const ISLAMIC_SECTOR = "ISLAMIC-SECTOR";

function bankOptions(banks: { code: string; name: string }[]) {
  return banks.map((bank) => ({ value: bank.code, label: bank.name }));
}

/** Deux vraies banques cotées du même type : leur contraste apprend le plus par défaut (EXT-181). */
function listedPair(banks: BankSummaryResponse[]): [string, string] {
  const [first, second] = banks.filter(
    (bank) => bank.isListed === true && bank.bankType === "CONVENTIONAL",
  );
  return [first?.code ?? CONVENTIONAL_SECTOR, second?.code ?? ISLAMIC_SECTOR];
}

/**
 * L'espace « Explainable AI & vulnérabilité » (XAI-ST-01 à 06, EXT-223) : une carte par question,
 * une réponse en une phrase et le graphique qui la justifie, le violet de l'IA pour repère. Tout
 * vient du scénario enregistré, rejoué sur la même chaîne ; la méthode est derrière ⓘ.
 */
export function StressQuestions({
  run,
  banks,
}: {
  run: StressRunResponse;
  banks: BankSummaryResponse[];
}) {
  const { explanations, problem, retry } = useStressExplanations(run.id);
  const [chosenCode, setChosenCode] = useState(run.banks[0]?.bankCode ?? "");
  const [defaultFirst, defaultSecond] = listedPair(banks);
  const [firstCode, setFirstCode] = useState(defaultFirst);
  const [secondCode, setSecondCode] = useState(defaultSecond);
  const chosen = explanations?.banks.find((bank) => bank.bankCode === chosenCode);
  const reference = explanations === null ? null : referenceBank(explanations.panel, chosenCode);
  return (
    <section aria-labelledby="questions-du-test" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <BrainCircuit size={20} aria-hidden="true" className="text-ai-text" />
          <h2 id="questions-du-test" className="text-lg">
            Explainable AI & vulnérabilité
          </h2>
          <InfoBubble
            code="shap-value"
            label="Valeur de Shapley"
            context="Ici, elle est exacte : le calcul rejoue le scénario pour chaque combinaison."
          />
          {explanations?.method !== undefined && (
            <CardHint title="Méthode des explications" text={explanations.method} />
          )}
        </div>
      </div>
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {explanations === null && problem === null && <Skeleton className="h-96 w-full" />}
      {explanations !== null && chosen !== undefined && (
        <>
          <div className="max-w-sm">
            <SelectField
              label="Banque expliquée"
              value={chosenCode}
              onChange={(event) => {
                setChosenCode(event.target.value);
              }}
              options={explanations.banks.map((bank) => ({
                value: bank.bankCode,
                label: bank.bankName,
              }))}
            />
          </div>
          {/* Chaque question dans sa case, le violet de l'IA en liseré (EXT-223) */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2 [&>div>section]:border-t-2 [&>div>section]:border-t-ai/60 [&>section]:border-t-2 [&>section]:border-t-ai/60">
            <ShockDriversCard bank={chosen} />
            <LossChannelsCard bank={chosen} />
            {reference !== null && (
              <BankGapCard
                runId={run.id}
                question="Pourquoi cette banque est-elle plus vulnérable ?"
                first={reference.code}
                second={chosenCode}
              />
            )}
            <BankGapCard
              runId={run.id}
              question="Qu'est-ce qui sépare une banque conventionnelle d'une banque islamique ?"
              first={CONVENTIONAL_SECTOR}
              second={ISLAMIC_SECTOR}
            />
            <div className="xl:col-span-2">
              <BankGapCard
                runId={run.id}
                question="Pourquoi ces deux banques divergent-elles ?"
                first={firstCode}
                second={secondCode}
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <SelectField
                    label="Première banque"
                    value={firstCode}
                    onChange={(event) => {
                      setFirstCode(event.target.value);
                    }}
                    options={bankOptions(explanations.panel)}
                  />
                  <SelectField
                    label="Seconde banque"
                    value={secondCode}
                    onChange={(event) => {
                      setSecondCode(event.target.value);
                    }}
                    options={bankOptions(explanations.panel)}
                  />
                </div>
              </BankGapCard>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
