import { Plus, Trash2 } from "lucide-react";
import { type SyntheticEvent, useState } from "react";

import type { PolicyRuleRequestSeverity } from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import { usePolicyActions } from "../hooks/usePolicies";
import { PolicyTargetField } from "./PolicyTargetField";
import {
  basisPointsToShare,
  POLICY_KIND_OPTIONS,
  type PolicyRuleKind,
  percentToBasisPoints,
} from "../utils/structuring-text";

const SEVERITIES = [
  { value: "WARN", label: "Avertir" },
  { value: "BLOCK", label: "Bloquer" },
];
const MAX_RULES = 12;

interface DraftRule {
  key: number;
  kind: PolicyRuleKind;
  target: string;
  percent: string;
  severity: PolicyRuleRequestSeverity;
}

/**
 * Proposer une politique de diversification (EXT-145) : des limites de répartition. Elle attend
 * la validation de l'administration avant qu'un trader puisse l'adopter.
 */
export function PolicyForm({ onDone }: { onDone: () => void }) {
  const actions = usePolicyActions();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [rules, setRules] = useState<DraftRule[]>([
    { key: 1, kind: "MAX_SECTOR_WEIGHT", target: "", percent: "30", severity: "WARN" },
  ]);
  const isReadable = rules.every((rule) => percentToBasisPoints(rule.percent) !== null);
  const update = (key: number, change: Partial<DraftRule>) => {
    setRules((current) =>
      current.map((rule) => (rule.key === key ? { ...rule, ...change } : rule)),
    );
  };
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    actions.propose(
      {
        name,
        description,
        rules: rules.map((rule) => ({
          kind: rule.kind,
          target: rule.target.trim() === "" ? null : rule.target.trim(),
          threshold: basisPointsToShare(percentToBasisPoints(rule.percent) ?? 0),
          severity: rule.severity,
        })),
      },
      onDone,
    );
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <TextField
        label="Nom"
        value={name}
        maxLength={80}
        onChange={(event) => {
          setName(event.target.value);
        }}
      />
      <TextField
        label="Description"
        hint="Facultative : pourquoi ces limites."
        value={description}
        maxLength={300}
        onChange={(event) => {
          setDescription(event.target.value);
        }}
      />
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-1 text-sm font-medium text-text">Règles</legend>
        {rules.map((rule, index) => (
          <div
            key={rule.key}
            className="grid grid-cols-2 items-end gap-2 border-t border-border pt-3 sm:grid-cols-[1.4fr_1fr_6rem_1fr_auto]"
          >
            <SelectField
              label={`Règle ${String(index + 1)}`}
              options={POLICY_KIND_OPTIONS}
              value={rule.kind}
              className="col-span-2 sm:col-span-1"
              onChange={(event) => {
                // Une cible ne vaut que pour son type : changer de type repart de « toutes »
                update(rule.key, { kind: event.target.value as PolicyRuleKind, target: "" });
              }}
            />
            <PolicyTargetField
              kind={rule.kind}
              value={rule.target}
              onChange={(target) => {
                update(rule.key, { target });
              }}
            />
            <TextField
              label="Au plus (%)"
              inputMode="decimal"
              value={rule.percent}
              onChange={(event) => {
                update(rule.key, { percent: event.target.value });
              }}
            />
            <SelectField
              label="Si dépassé"
              options={SEVERITIES}
              value={rule.severity}
              onChange={(event) => {
                update(rule.key, { severity: event.target.value as PolicyRuleRequestSeverity });
              }}
            />
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Retirer la règle ${String(index + 1)}`}
              disabled={rules.length <= 1}
              icon={<Trash2 size={16} aria-hidden="true" />}
              onClick={() => {
                setRules((current) => current.filter((item) => item.key !== rule.key));
              }}
            />
          </div>
        ))}
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          disabled={rules.length >= MAX_RULES}
          icon={<Plus size={16} aria-hidden="true" />}
          onClick={() => {
            setRules((current) => [
              ...current,
              {
                key: Math.max(...current.map((item) => item.key)) + 1,
                kind: "MAX_POSITION_WEIGHT",
                target: "",
                percent: "25",
                severity: "WARN",
              },
            ]);
          }}
        >
          Ajouter une règle
        </Button>
      </fieldset>
      {actions.proposeProblem !== null && (
        <Notice tone="error" title="Politique refusée">
          {actions.proposeProblem.detail}
        </Notice>
      )}
      <Button type="submit" disabled={!isReadable || actions.isProposing}>
        Proposer la politique
      </Button>
    </form>
  );
}
