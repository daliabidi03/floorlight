import { useState } from "react";

import { InstrumentChoice } from "@/features/strategies/components/InstrumentChoice";
import type { HedgeRequest } from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TextField } from "@/shared/ui/TextField";

import { useHedgeEvaluation } from "../hooks/useHedgeEvaluation";
import { HedgeResult } from "./HedgeResult";

/**
 * À l'ouverture : du pétrole WTI couvert par du Brent, deux historiques réels en dollars (un
 * historique synthétique, tiré pour chaque instrument indépendamment des autres, n'a aucune
 * corrélation à apprendre).
 */
const DEFAULT_EXPOSURE = "CL";
const DEFAULT_HEDGE = "BZ";
const DEFAULT_VALUE = "10000";
const MIN_VALUE = 100;
const MAX_VALUE = 100_000_000;
const AMOUNT_PATTERN = /^\d+([.,]\d{1,2})?$/;

/** Montant saisi (« 10 000,50 ») en texte décimal de l'API, ou null s'il est hors bornes. */
function exposureValueOf(text: string): string | null {
  const compact = text.replace(/\s/g, "");
  if (!AMOUNT_PATTERN.test(compact)) {
    return null;
  }
  const value = compact.replace(",", ".");
  return Number(value) >= MIN_VALUE && Number(value) <= MAX_VALUE ? value : null;
}

/**
 * Laboratoire de la couverture (FOR-04) : une position à couvrir, un instrument pour la couvrir ;
 * le moteur estime le ratio de variance minimale sur la première moitié de l'année et vérifie la
 * couverture sur la seconde, qu'il n'a pas vue.
 */
export function HedgeLab() {
  const [exposureSymbol, setExposureSymbol] = useState(DEFAULT_EXPOSURE);
  const [hedgeSymbol, setHedgeSymbol] = useState(DEFAULT_HEDGE);
  const [valueText, setValueText] = useState(DEFAULT_VALUE);
  const exposureValue = exposureValueOf(valueText);
  const request: HedgeRequest | null =
    exposureValue === null ? null : { exposureSymbol, hedgeSymbol, exposureValue };
  const evaluation = useHedgeEvaluation(request);
  const result = evaluation.result;
  return (
    <div className="flex flex-col gap-6">
      <Card title="Couverture à étudier" headingLevel={2}>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <InstrumentChoice
            symbol={exposureSymbol}
            onChoose={setExposureSymbol}
            label="Position à couvrir"
            searchTitle="Choisir la position à couvrir"
          />
          <InstrumentChoice
            symbol={hedgeSymbol}
            onChoose={setHedgeSymbol}
            label="Instrument de couverture"
            searchTitle="Choisir l'instrument de couverture"
          />
          <TextField
            label="Valeur de la position"
            inputMode="decimal"
            value={valueText}
            hint="Dans la devise des deux instruments."
            error={
              exposureValue === null
                ? "Un montant de 100 à 100 000 000, au centime près."
                : undefined
            }
            onChange={(event) => {
              setValueText(event.target.value);
            }}
          />
        </div>
      </Card>
      <p role="status" className="min-h-5 text-sm text-text-muted">
        {evaluation.isEvaluating && request !== null ? "Calcul en cours…" : ""}
      </p>
      {evaluation.problem !== null ? (
        <Notice tone="warning" title="Couverture impossible avec ces réglages">
          {evaluation.problem}
        </Notice>
      ) : result === null ? (
        request !== null && (
          <div aria-busy="true" className="flex flex-col gap-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-80 w-full" />
          </div>
        )
      ) : (
        <HedgeResult result={result} isEvaluating={evaluation.isEvaluating} />
      )}
    </div>
  );
}
