import { Pencil, X } from "lucide-react";

import { Button } from "@/shared/ui/Button";

import type { BuiltChoice } from "../utils/backtest-form";

interface BuiltStrategyProps {
  rank: number;
  choice: BuiltChoice;
  onEdit: () => void;
  onRemove: () => void;
  canRemove: boolean;
}

/** Une stratégie construite sans code : son nom et ses règles en français. */
export function BuiltStrategy({ rank, choice, onEdit, onRemove, canRemove }: BuiltStrategyProps) {
  return (
    <li className="flex flex-col gap-2 rounded-card border border-border p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="font-medium text-text">
          {rank + 1}. {choice.name}
        </p>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="sm"
            icon={<Pencil size={16} aria-hidden="true" />}
            aria-label={`Modifier ${choice.name}`}
            onClick={onEdit}
          />
          {canRemove && (
            <Button
              variant="ghost"
              size="sm"
              icon={<X size={16} aria-hidden="true" />}
              aria-label={`Retirer ${choice.name}`}
              onClick={onRemove}
            />
          )}
        </div>
      </div>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-text-muted">
        {choice.rulesText.map((sentence) => (
          <li key={sentence}>{sentence}</li>
        ))}
      </ul>
    </li>
  );
}
