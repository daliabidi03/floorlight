import { ChartLine } from "lucide-react";
import { Popover } from "radix-ui";

import { Button } from "@/shared/ui/Button";
import { InfoBubble } from "@/shared/ui/InfoBubble";

import {
  INDICATOR_CHOICES,
  INDICATOR_EXPLANATIONS,
  MAX_SELECTED_INDICATORS,
} from "../utils/indicator-catalogue";

interface IndicatorPickerProps {
  selected: string[];
  onChange: (specs: string[]) => void;
}

/**
 * Choix des indicateurs superposés au graphique (ANA-01) : chacun avec sa bulle « C'est quoi ? ».
 * Au plus 4 à la fois : au-delà, le graphique ne se lit plus (docs/02 §6).
 */
export function IndicatorPicker({ selected, onChange }: IndicatorPickerProps) {
  const isFull = selected.length >= MAX_SELECTED_INDICATORS;
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button variant="secondary" size="sm" icon={<ChartLine size={16} aria-hidden="true" />}>
          Indicateurs ({selected.length})
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={4}
          collisionPadding={16}
          className="z-50 w-80 max-w-[calc(100vw-2rem)] rounded-card border border-border bg-surface-2 p-4 text-sm text-text"
        >
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-2 font-semibold">Indicateurs techniques</legend>
            {INDICATOR_CHOICES.map((choice) => {
              const isChecked = selected.includes(choice.spec);
              const explanation = INDICATOR_EXPLANATIONS[choice.kind];
              return (
                <div key={choice.spec} className="flex items-center justify-between gap-2">
                  <label className="flex min-h-10 flex-1 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      disabled={!isChecked && isFull}
                      onChange={() => {
                        onChange(
                          isChecked
                            ? selected.filter((spec) => spec !== choice.spec)
                            : [...selected, choice.spec],
                        );
                      }}
                      className="size-4 accent-[var(--accent)]"
                    />
                    {choice.label}
                  </label>
                  <InfoBubble
                    term={explanation.term}
                    definition={explanation.definition}
                    example={explanation.example}
                  />
                </div>
              );
            })}
          </fieldset>
          <p className="mt-3 text-xs text-text-muted">
            {MAX_SELECTED_INDICATORS} indicateurs au plus à la fois, pour que le graphique reste
            lisible.
          </p>
          <Popover.Arrow className="fill-border" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
