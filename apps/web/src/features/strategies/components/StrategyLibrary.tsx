import { Plus } from "lucide-react";

import type { StrategyTemplateResponse } from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";

interface StrategyLibraryProps {
  templates: StrategyTemplateResponse[];
  onAdd: (template: StrategyTemplateResponse) => void;
  isFull: boolean;
}

/** La bibliothèque (ANA-04) : chaque stratégie s'ajoute à la comparaison, plusieurs fois si besoin
 * (avec d'autres paramètres), jusqu'à 6. */
export function StrategyLibrary({ templates, onAdd, isFull }: StrategyLibraryProps) {
  return (
    <ul aria-label="Bibliothèque de stratégies" className="flex flex-wrap gap-2">
      {templates.map((template) => (
        <li key={template.id}>
          <Button
            variant="secondary"
            size="sm"
            icon={<Plus size={16} aria-hidden="true" />}
            disabled={isFull}
            onClick={() => {
              onAdd(template);
            }}
          >
            {template.name}
          </Button>
        </li>
      ))}
    </ul>
  );
}
