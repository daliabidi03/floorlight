import { Check, Plus } from "lucide-react";

import type { StrategyTemplateResponse } from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";

import { choiceOf, strategyKeyOf } from "../utils/backtest-form";

interface StrategyLibraryProps {
  templates: StrategyTemplateResponse[];
  onAdd: (template: StrategyTemplateResponse) => void;
  isFull: boolean;
  /** Les clés des stratégies déjà choisies : une copie identique n'est pas proposée (EXT-32). */
  chosenKeys: string[];
}

/**
 * La bibliothèque (ANA-04, EXT-32) : chaque stratégie dit son idée, quand elle marche et quand elle
 * échoue, en langage simple. Elle s'ajoute à la comparaison jusqu'à 6 ; une seconde fois seulement
 * avec d'autres paramètres : deux copies identiques ne montreraient rien.
 */
export function StrategyLibrary({ templates, onAdd, isFull, chosenKeys }: StrategyLibraryProps) {
  return (
    <ul aria-label="Bibliothèque de stratégies" className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {templates.map((template) => {
        const isChosen = chosenKeys.includes(strategyKeyOf(choiceOf(template)));
        return (
          <li
            key={template.id}
            className="flex flex-col gap-2 rounded-card border border-border p-4 text-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="font-medium text-text">{template.name}</p>
              <Button
                variant="secondary"
                size="sm"
                icon={
                  isChosen ? (
                    <Check size={16} aria-hidden="true" />
                  ) : (
                    <Plus size={16} aria-hidden="true" />
                  )
                }
                aria-label={
                  isChosen ? `${template.name} : déjà choisie` : `Ajouter ${template.name}`
                }
                disabled={isFull || isChosen}
                onClick={() => {
                  onAdd(template);
                }}
              >
                {isChosen ? "Déjà choisie" : "Ajouter"}
              </Button>
            </div>
            <p className="text-text">{template.description}</p>
            <dl className="grid gap-1 text-text-muted">
              <div>
                <dt className="inline font-medium text-gain-text">Quand elle marche : </dt>
                <dd className="inline">{template.worksWhen}</dd>
              </div>
              <div>
                <dt className="inline font-medium text-loss-text">Quand elle échoue : </dt>
                <dd className="inline">{template.failsWhen}</dd>
              </div>
            </dl>
            {isChosen && template.parameters.length > 0 && (
              <p className="text-xs text-text-muted">
                Pour la comparer avec d'autres réglages, changez d'abord ceux de la stratégie
                choisie.
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
