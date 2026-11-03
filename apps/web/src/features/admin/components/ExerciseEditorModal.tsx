import { useState } from "react";

import type {
  ExerciseCheckKindResponse,
  ExerciseContentResponse,
  ExerciseRequest,
  ExerciseRequestAssetClass,
  ExerciseRequestCheck,
} from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { TextAreaField } from "@/shared/ui/TextAreaField";
import { TextField } from "@/shared/ui/TextField";

import { decimal } from "../utils/lesson-content-form";

/** Ce que vérifie chaque exercice (FOR-03), dit en clair : un nouveau type sans libellé ne compile pas. */
const CHECK_LABELS: Record<ExerciseRequestCheck, string> = {
  MARKET_BUY_FILLED: "Un achat au marché exécuté",
  LIMIT_BUY_WAITING: "Un achat à cours limité en attente, sous le dernier cours",
  PARTIAL_SALE: "Une vente qui laisse une partie de la position",
  STOP_LOSS_BETWEEN: "Un stop-loss entre deux pourcentages",
  REWARD_TO_RISK: "Un stop-loss et un take-profit, l'objectif plus loin",
  TRAILING_STOP_BETWEEN: "Un stop suiveur entre deux pourcentages",
  ASSET_CLASSES_IN_ONE_PORTFOLIO: "Plusieurs classes d'actifs dans un portefeuille",
  HOLD_ASSET_CLASS: "Une position dans une classe d'actifs",
};

/** Une classe d'actifs choisie : la vérification « détenir une classe » en demande une. */
type AssetClass = NonNullable<ExerciseRequestAssetClass>;

const ASSET_CLASS_LABELS: Record<AssetClass, string> = {
  EQUITY: "Actions",
  BOND: "Obligations",
  COMMODITY: "Matières premières",
  FOREX: "Devises",
};

interface ExerciseEditorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exercise: ExerciseContentResponse | null;
  checks: ExerciseCheckKindResponse[];
  onSave: (exercise: ExerciseRequest) => void;
  isSaving: boolean;
  problem: string | null;
}

/**
 * Un exercice pratique (FOR-03, ADR-027 D4) : une vérification du catalogue, corrigée par le code,
 * ses seuils bornés, sa consigne et l'écran où le faire. Une modification vaut pour les
 * vérifications suivantes.
 */
export function ExerciseEditorModal({
  open,
  onOpenChange,
  exercise,
  checks,
  onSave,
  isSaving,
  problem,
}: ExerciseEditorModalProps) {
  const [title, setTitle] = useState(exercise?.title ?? "");
  const [instructions, setInstructions] = useState(exercise?.instructions ?? "");
  const [check, setCheck] = useState<ExerciseRequestCheck>(exercise?.check ?? "MARKET_BUY_FILLED");
  const [parameters, setParameters] = useState<Record<string, string>>(
    Object.fromEntries(
      Object.entries(exercise?.parameters ?? {}).map(([name, value]) => [name, String(value)]),
    ),
  );
  const [assetClass, setAssetClass] = useState<AssetClass>(exercise?.assetClass ?? "EQUITY");
  const [label, setLabel] = useState(exercise?.simulatorLink.label ?? "Ouvrir le ticket d'ordre");
  const [path, setPath] = useState(exercise?.simulatorLink.path ?? "/trade");
  const chosen = checks.find((kind) => kind.check === check);
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      isWide
      title={exercise === null ? "Ajouter un exercice" : `Modifier « ${exercise.title} »`}
      description="L'élève le fait dans le simulateur ; la vérification lit l'état réel de son compte."
      footer={
        <Button
          disabled={isSaving}
          onClick={() => {
            onSave({
              title,
              instructions,
              check,
              parameters: Object.fromEntries(
                (chosen?.parameterNames ?? []).map((name) => [
                  name,
                  decimal(parameters[name] ?? ""),
                ]),
              ),
              ...(chosen?.needsAssetClass === true ? { assetClass } : {}),
              simulatorLink: { label, path },
            });
          }}
        >
          {exercise === null ? "Ajouter l'exercice" : "Enregistrer l'exercice"}
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        {problem !== null && (
          <Notice tone="error" title="Exercice non enregistré">
            {problem}
          </Notice>
        )}
        <TextField
          label="Titre"
          maxLength={90}
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
          }}
        />
        <TextAreaField
          label="Consigne"
          rows={2}
          maxLength={400}
          value={instructions}
          onChange={(event) => {
            setInstructions(event.target.value);
          }}
        />
        <SelectField
          label="Ce qui est vérifié"
          value={check}
          options={checks.map((kind) => ({ value: kind.check, label: CHECK_LABELS[kind.check] }))}
          onChange={(event) => {
            setCheck(event.target.value as ExerciseRequestCheck);
          }}
        />
        {chosen !== undefined && chosen.parameterNames.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            {chosen.parameterNames.map((name) => (
              <TextField
                key={name}
                label={`Seuil : ${name}`}
                inputMode="decimal"
                value={parameters[name] ?? ""}
                onChange={(event) => {
                  setParameters({ ...parameters, [name]: event.target.value });
                }}
              />
            ))}
          </div>
        )}
        {chosen?.needsAssetClass === true && (
          <SelectField
            label="Classe d'actifs"
            value={assetClass}
            options={Object.entries(ASSET_CLASS_LABELS).map(([value, text]) => ({
              value,
              label: text,
            }))}
            onChange={(event) => {
              setAssetClass(event.target.value as AssetClass);
            }}
          />
        )}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <TextField
            label="Libellé du lien"
            value={label}
            onChange={(event) => {
              setLabel(event.target.value);
            }}
          />
          <TextField
            label="Écran du simulateur"
            value={path}
            onChange={(event) => {
              setPath(event.target.value);
            }}
          />
        </div>
      </div>
    </Modal>
  );
}
