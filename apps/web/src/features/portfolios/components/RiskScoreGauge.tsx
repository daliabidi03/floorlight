import { CircleCheck, OctagonX, TriangleAlert } from "lucide-react";

import type { PreTradeCheckResponseLight } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";

import { LIGHT_LABELS } from "../utils/limit-labels";

/** Couleur et icône de chaque feu : la couleur n'est jamais le seul signal (NFR-02). */
const LIGHT_STYLES: Record<
  PreTradeCheckResponseLight,
  { bar: string; text: string; Icon: typeof CircleCheck }
> = {
  GREEN: { bar: "bg-gain", text: "text-gain-text", Icon: CircleCheck },
  ORANGE: { bar: "bg-warning", text: "text-warning-text", Icon: TriangleAlert },
  RED: { bar: "bg-loss", text: "text-loss-text", Icon: OctagonX },
};

/**
 * Le feu de risque en un coup d'œil (RSK-01, F-RSK-11) : couleur, icône et mot, score de 0 à 100
 * sur une jauge avec un repère au seuil d'avertissement (60). Sert au feu d'un ordre comme à celui
 * du portefeuille tel qu'il est.
 */
export function RiskScoreGauge({
  light,
  score,
  note,
}: {
  light: PreTradeCheckResponseLight;
  score: number;
  /** Ce que signifient le repère et le bout de la jauge, dans le contexte de l'écran. */
  note: string;
}) {
  const { bar, text, Icon } = LIGHT_STYLES[light];
  return (
    <div className="flex flex-col gap-2">
      <p className={classNames("flex items-center gap-2 font-semibold", text)}>
        <Icon size={18} aria-hidden="true" />
        {LIGHT_LABELS[light]} · score {String(score)} sur 100
      </p>
      <div
        className="relative h-2 w-full overflow-hidden rounded-full bg-border"
        aria-hidden="true"
      >
        <div
          className={classNames("h-full rounded-full", bar)}
          style={{ width: `${String(Math.max(score, 2))}%` }}
        />
        <span className="absolute inset-y-0 left-[60%] w-0.5 bg-text-muted" />
      </div>
      <p className="text-xs text-text-muted">{note}</p>
    </div>
  );
}
