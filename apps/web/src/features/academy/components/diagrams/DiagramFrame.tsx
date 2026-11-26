import { RotateCcw } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/shared/ui/Button";
import { DataBadge } from "@/shared/ui/DataBadge";
import { BriefText } from "@/shared/ui/BriefText";

import { type DiagramResult, DiagramResults } from "./DiagramResults";

interface DiagramFrameProps {
  caption: string;
  /** Les curseurs (et, pour certains schémas, le choix d'une variante). */
  controls: ReactNode;
  results: DiagramResult[];
  /** Le dessin du schéma ; ses chiffres sont aussi dans les résultats, écrits en texte. */
  figure?: ReactNode;
  isChanged: boolean;
  onReset: () => void;
  /** Le schéma s'appuie sur une série de cours d'illustration (règle d'or 6). */
  isSynthetic?: boolean;
}

/**
 * Cadre d'un schéma interactif de leçon (FOR-01, ADR-023 D4) : la légende dit quoi faire, les
 * curseurs à gauche, le dessin et les résultats à droite ; « Revenir à l'exemple » remet les
 * valeurs de la leçon.
 */
export function DiagramFrame({
  caption,
  controls,
  results,
  figure,
  isChanged,
  onReset,
  isSynthetic = false,
}: DiagramFrameProps) {
  return (
    <section
      data-audit-content=""
      aria-label="Schéma interactif"
      className="flex flex-col gap-5 rounded-card surface-glass border p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex max-w-prose flex-col gap-1">
          <h2 className="text-base font-semibold text-text">Schéma interactif</h2>
          <BriefText title="Schéma interactif" text={caption} className="text-sm text-text-muted" />
        </div>
        {/* Les chiffres d'un schéma sont un exemple de la leçon, jamais un cours du marché */}
        <DataBadge kind={isSynthetic ? "synthetic" : "demo"} />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="flex flex-col gap-4">
          {controls}
          <Button
            variant="ghost"
            size="sm"
            icon={<RotateCcw size={16} aria-hidden="true" />}
            disabled={!isChanged}
            onClick={onReset}
            className="self-start"
          >
            Revenir à l'exemple
          </Button>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          {figure}
          <DiagramResults results={results} />
        </div>
      </div>
    </section>
  );
}
