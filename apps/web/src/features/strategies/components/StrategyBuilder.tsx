import { Check } from "lucide-react";
import { useState } from "react";

import type { StrategyTemplateResponse } from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import { useRulesCheck } from "../hooks/useRulesCheck";
import { BUILT_NAME_MAX_LENGTH, type BuiltChoice } from "../utils/backtest-form";
import {
  draftOf,
  fractionOf,
  percentTextOf,
  rulesOf,
  startingRules,
} from "../utils/strategy-rules";
import { ConditionsEditor } from "./ConditionsEditor";

interface StrategyBuilderProps {
  templates: StrategyTemplateResponse[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** La stratégie à modifier, ou rien pour en construire une nouvelle. */
  initial: BuiltChoice | null;
  onSave: (choice: BuiltChoice) => void;
}

const NO_TEMPLATE = "";
const DEFAULT_NAME = "Ma stratégie";

/**
 * Constructeur de stratégie sans code (ANA-04) : conditions d'entrée et de sortie sur des
 * indicateurs, stop-loss et take-profit. Les règles sont vérifiées par le serveur pendant la
 * saisie, et lues en français simple ; elles peuvent partir d'une stratégie de la bibliothèque.
 */
export function StrategyBuilder({
  templates,
  open,
  onOpenChange,
  initial,
  onSave,
}: StrategyBuilderProps) {
  const [name, setName] = useState(initial?.name ?? DEFAULT_NAME);
  const [draft, setDraft] = useState(() => draftOf(initial?.rules ?? startingRules()));
  const [stopLossText, setStopLossText] = useState(percentTextOf(initial?.rules.stopLoss));
  const [takeProfitText, setTakeProfitText] = useState(percentTextOf(initial?.rules.takeProfit));
  const stopLoss = fractionOf(stopLossText);
  const takeProfit = fractionOf(takeProfitText);
  const rules = rulesOf({ ...draft, stopLoss: stopLoss ?? null, takeProfit: takeProfit ?? null });
  const check = useRulesCheck(rules);
  const result = check.result;
  const canSave =
    name.trim() !== "" &&
    stopLoss !== undefined &&
    takeProfit !== undefined &&
    !check.isChecking &&
    result?.isValid === true;

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      isWide
      title={initial === null ? "Construire une stratégie" : "Modifier la stratégie"}
      description="Des conditions sur les indicateurs, sans écrire de code. La décision se prend à la clôture, l'ordre passe le lendemain à l'ouverture."
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => {
              onOpenChange(false);
            }}
          >
            Annuler
          </Button>
          <Button
            icon={<Check size={16} aria-hidden="true" />}
            disabled={!canSave}
            onClick={() => {
              if (result !== null) {
                onSave({ source: "built", name: name.trim(), rules, rulesText: result.rulesText });
              }
            }}
          >
            {initial === null ? "Ajouter à la comparaison" : "Enregistrer"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextField
            label="Nom"
            maxLength={BUILT_NAME_MAX_LENGTH}
            value={name}
            error={name.trim() === "" ? "Donnez un nom à la stratégie." : undefined}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
          <SelectField
            label="Partir d'une stratégie de la bibliothèque"
            value={NO_TEMPLATE}
            options={[
              { value: NO_TEMPLATE, label: "Choisir…" },
              ...templates
                .filter((template) => template.rules.entry.length > 0)
                .map((template) => ({ value: template.id, label: template.name })),
            ]}
            onChange={(event) => {
              const template = templates.find((item) => item.id === event.target.value);
              if (template !== undefined) {
                setDraft(draftOf(template.rules));
                setStopLossText(percentTextOf(template.rules.stopLoss));
                setTakeProfitText(percentTextOf(template.rules.takeProfit));
                setName(`${template.name} (modifiée)`.slice(0, BUILT_NAME_MAX_LENGTH));
              }
            }}
          />
        </div>
        <ConditionsEditor
          title="Acheter quand"
          conditions={draft.entry}
          match={draft.entryMatch}
          canBeEmpty={false}
          onChange={(entry, entryMatch) => {
            setDraft({ ...draft, entry, entryMatch });
          }}
        />
        <ConditionsEditor
          title="Vendre quand"
          conditions={draft.exit}
          match={draft.exitMatch}
          canBeEmpty
          onChange={(exit, exitMatch) => {
            setDraft({ ...draft, exit, exitMatch });
          }}
        />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextField
            label="Stop-loss (%)"
            glossaryCode="stop-loss"
            inputMode="decimal"
            hint="Vendre si le cours clôture ce pourcentage sous le prix d'entrée. Vide : aucun."
            value={stopLossText}
            error={stopLoss === undefined ? "Un pourcentage en chiffres, ou rien." : undefined}
            onChange={(event) => {
              setStopLossText(event.target.value);
            }}
          />
          <TextField
            label="Take-profit (%)"
            glossaryCode="take-profit"
            inputMode="decimal"
            hint="Vendre si le cours clôture ce pourcentage au-dessus. Vide : aucun."
            value={takeProfitText}
            error={takeProfit === undefined ? "Un pourcentage en chiffres, ou rien." : undefined}
            onChange={(event) => {
              setTakeProfitText(event.target.value);
            }}
          />
        </div>
        <section
          aria-label="La stratégie en français"
          aria-busy={check.isChecking}
          className="flex flex-col gap-2 rounded-card bg-surface-2 p-4 text-sm"
        >
          <h3 className="font-medium text-text">En français</h3>
          {result !== null && result.rulesText.length > 0 ? (
            <ul className="flex list-disc flex-col gap-1 pl-5 text-text">
              {result.rulesText.map((sentence) => (
                <li key={sentence}>{sentence}</li>
              ))}
            </ul>
          ) : (
            <p className="text-text-muted">
              {check.error === null ? "Vérification…" : "La vérification est indisponible."}
            </p>
          )}
        </section>
        {result !== null && !result.isValid && result.problem !== null && (
          <Notice tone="warning" title="À corriger avant d'ajouter la stratégie">
            {result.problem}
          </Notice>
        )}
      </div>
    </Modal>
  );
}
