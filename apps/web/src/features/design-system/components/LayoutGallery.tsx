import { Plus } from "lucide-react";

import { formatPercent } from "@/shared/i18n/format";
import { trendOf } from "@/shared/lib/trend";
import { Button } from "@/shared/ui/Button";
import { PageHeader } from "@/shared/ui/PageHeader";
import { TrendIcon } from "@/shared/ui/TrendIcon";

const EXAMPLE_CHANGES = [0.0241, -0.0118, 0];

/**
 * Homogénéité des écrans (étape C) : l'en-tête commun de chaque écran, et la même flèche pour
 * toute variation (prix, portefeuille, indicateur).
 */
export function LayoutGallery() {
  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-card border border-border p-5">
        <PageHeader
          headingLevel={3}
          title="Titre de l'écran, sous forme de question"
          description="Ce que l'écran permet, en une ou deux phrases ; les actions restent à droite, alignées sur la dernière ligne."
          actions={<Button icon={<Plus size={18} aria-hidden="true" />}>Ajouter</Button>}
        />
      </div>
      <ul aria-label="Variations" className="flex flex-wrap gap-6">
        {EXAMPLE_CHANGES.map((change) => {
          const trend = trendOf(change);
          return (
            <li
              key={change}
              className={
                trend === "up"
                  ? "flex items-center gap-1 font-numeric text-gain-text"
                  : trend === "down"
                    ? "flex items-center gap-1 font-numeric text-loss-text"
                    : "flex items-center gap-1 font-numeric text-text-muted"
              }
            >
              <TrendIcon trend={trend} />
              {formatPercent(change, 2)}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
