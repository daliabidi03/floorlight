import { Plus } from "lucide-react";

import type { Match } from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";

import {
  type DraftCondition,
  draftCondition,
  MAX_CONDITIONS,
  newCondition,
} from "../utils/strategy-rules";
import { ConditionRow } from "./ConditionRow";

interface ConditionsEditorProps {
  /** « Acheter quand », « Vendre quand ». */
  title: string;
  conditions: DraftCondition[];
  match: Match;
  onChange: (conditions: DraftCondition[], match: Match) => void;
  /** Une sortie peut n'avoir aucune condition (stop-loss, take-profit, ou garder jusqu'au bout). */
  canBeEmpty: boolean;
}

/** Les conditions d'entrée ou de sortie : toutes, ou au moins une, de 1 à 4. */
export function ConditionsEditor({
  title,
  conditions,
  match,
  onChange,
  canBeEmpty,
}: ConditionsEditorProps) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-medium text-text">{title}</h3>
        {conditions.length > 1 && (
          <SegmentedControl<Match>
            label={`${title} : combien de conditions`}
            value={match}
            options={[
              { value: "ALL", label: "toutes" },
              { value: "ANY", label: "au moins une" },
            ]}
            onChange={(next) => {
              onChange(conditions, next);
            }}
          />
        )}
      </div>
      <ol className="flex flex-col gap-3">
        {conditions.map((condition, index) => (
          <ConditionRow
            key={condition.id}
            label={`Condition ${String(index + 1)}`}
            condition={condition}
            canRemove={canBeEmpty || conditions.length > 1}
            onRemove={() => {
              onChange(
                conditions.filter((_, position) => position !== index),
                match,
              );
            }}
            onChange={(next) => {
              onChange(
                conditions.map((item, position) =>
                  position === index ? { ...next, id: item.id } : item,
                ),
                match,
              );
            }}
          />
        ))}
      </ol>
      <div>
        <Button
          variant="secondary"
          size="sm"
          icon={<Plus size={16} aria-hidden="true" />}
          disabled={conditions.length >= MAX_CONDITIONS}
          onClick={() => {
            onChange([...conditions, draftCondition(newCondition())], match);
          }}
        >
          Ajouter une condition
        </Button>
      </div>
    </section>
  );
}
