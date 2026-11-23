import { useCallback, useState } from "react";

import { formatNumber } from "@/shared/i18n/format";
import { Card } from "@/shared/ui/Card";
import { StepChain } from "@/shared/ui/StepChain";

import { draftSlices } from "../utils/draft-allocation";
import { WHOLE_BASIS_POINTS, totalBasisPoints } from "../utils/structuring-text";
import { AllocationRing } from "./AllocationRing";
import { type DraftShare, ModelPortfolioForm } from "./ModelPortfolioForm";

const BASIS_POINTS_PER_PERCENT = 100;
const STEP_ASSETS = 0;
const STEP_WEIGHTS = 1;
const STEP_CHECK = 2;
const STEP_VIEW = 3;

const STEPS = [
  { title: "Actifs", text: "Choisissez les instruments." },
  { title: "Pondérations", text: "Donnez à chacun sa part." },
  { title: "Validation", text: "Le total fait 100 %." },
  { title: "Visualisation", text: "L'anneau redit vos parts." },
  { title: "Enregistrement", text: "Le serveur mesure le modèle." },
];

/**
 * Construire un portefeuille modèle, en onglet (EXT-145, EXT-236) : les paramètres à gauche (40 %),
 * l'aperçu de la répartition à droite (60 %). L'aperçu ne dessine que les parts saisies ; le total
 * est vérifié ici et par le serveur, qui mesure ensuite le modèle (volatilité, VaR…) une fois
 * enregistré. Aucune autre action que « Construire le modèle » n'existe.
 */
export function ModelBuilderTab({ onBuilt }: { onBuilt: () => void }) {
  const [draft, setDraft] = useState<DraftShare[]>([]);
  const onDraftChange = useCallback((lines: DraftShare[]) => {
    setDraft(lines);
  }, []);
  const slices = draftSlices(draft);
  const total = totalBasisPoints(draft.map((line) => line.percent));
  const isWhole = total === WHOLE_BASIS_POINTS;
  // Où l'on en est : des actifs à choisir, des parts à donner, un total à ajuster, puis l'aperçu
  const currentStep =
    slices.length === 0
      ? STEP_ASSETS
      : total === null
        ? STEP_WEIGHTS
        : isWhole
          ? STEP_VIEW
          : STEP_CHECK;
  return (
    <div className="flex flex-col gap-6">
      <StepChain
        steps={STEPS}
        label="Construire un modèle, étape par étape"
        currentIndex={currentStep}
        isCompactOnPhone
      />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,40fr)_minmax(0,60fr)] xl:items-start">
        <Card isPanel title="Paramètres du modèle" headingLevel={2}>
          <ModelPortfolioForm onDone={onBuilt} onDraftChange={onDraftChange} />
        </Card>
        <div className="min-w-0 xl:sticky xl:top-4">
          <Card isPanel title="Aperçu de la répartition" headingLevel={2}>
            <div className="flex flex-col gap-5">
              <p
                className={
                  isWhole
                    ? "rounded-field border border-gain/40 bg-gain/10 px-3 py-2 text-sm text-gain-text"
                    : "rounded-field border border-border bg-surface-2 px-3 py-2 text-sm text-text-muted"
                }
              >
                {isWhole
                  ? "Total de 100 % : le modèle peut être construit."
                  : total === null
                    ? "Saisissez les parts : leur total doit faire 100 %."
                    : `Total : ${formatNumber(total / BASIS_POINTS_PER_PERCENT, 2)} % sur 100 %. Ajustez les parts.`}
              </p>
              {slices.length === 0 ? (
                <p className="text-sm text-text-muted">
                  Saisissez un symbole et sa part : la répartition s'affiche ici.
                </p>
              ) : (
                <AllocationRing label="Aperçu de la répartition saisie" lines={slices} />
              )}
              <p className="text-xs text-text-muted">
                Vos parts telles que saisies ; le risque du modèle est mesuré par le serveur après
                l'enregistrement.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
