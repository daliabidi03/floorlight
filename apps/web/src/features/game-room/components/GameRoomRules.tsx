import { formatRate } from "@/shared/i18n/format";
import type { GameRoomResponse, Nature } from "@/shared/lib/api/generated/market-engine";
import { DataBadge } from "@/shared/ui/DataBadge";

import { natureBadgeOf } from "../utils/game-labels";

import { allowedLossRangeOf } from "../utils/level-state";

/** Les trois types de scénario, dits pour un débutant (EXT-37, EXT-38, règle d'or 19). */
const NATURE_LEGEND: { nature: Nature; text: string }[] = [
  { nature: "FICTIVE", text: "un marché inventé pour l'exercice." },
  { nature: "SIMULATED", text: "une crise reconstituée par le moteur, calibrée sur l'époque." },
  { nature: "REAL", text: "les vrais cours de l'époque, rejoués." },
];

/**
 * « Comment réussir un niveau ? » (EXT-239 § 5.4) : l'objectif, la perte autorisée (celle de chaque
 * niveau, dont l'écart est lu sur les niveaux eux-mêmes), la nature du capital et la mention de
 * simulation éducative, telle que market-engine l'écrit.
 */
export function GameRoomRules({ room }: { room: GameRoomResponse }) {
  const range = allowedLossRangeOf(room.chapters.flatMap((chapter) => chapter.levels));
  return (
    <section
      aria-labelledby="regles-du-jeu"
      className="flex flex-col gap-3 rounded-card border border-accent/50 bg-surface-1 p-5"
    >
      <h2 id="regles-du-jeu" className="text-base font-semibold text-text">
        Comment réussir un niveau ?
      </h2>
      <p className="text-sm text-text">
        Finir le scénario en gain, sans perdre plus que la perte autorisée depuis le plus haut
        atteint.
      </p>
      <dl className="flex flex-col gap-2 text-sm">
        <div>
          <dt className="font-medium text-text">Objectif</dt>
          <dd className="text-text-muted">Terminer la partie avec un gain.</dd>
        </div>
        <div>
          <dt className="font-medium text-text">Perte maximale autorisée</dt>
          <dd className="text-text-muted">
            Annoncée par chaque niveau, mesurée depuis le plus haut atteint pendant la partie
            {range === null
              ? "."
              : range.min === range.max
                ? ` : ${formatRate(range.min, 0)}.`
                : ` : de ${formatRate(range.min, 0)} à ${formatRate(range.max, 0)} selon les niveaux.`}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-text">Capital</dt>
          <dd className="text-text-muted">
            Virtuel : aucun argent réel n'est engagé, rien ne se gagne ni ne se perd hors du jeu.
          </dd>
        </div>
        {room.isTester && (
          <div>
            <dt className="font-medium text-text">Mode test</dt>
            <dd className="text-text-muted">Vos parties de test ne comptent pas au classement.</dd>
          </div>
        )}
      </dl>
      <div className="flex flex-col gap-2 border-t border-border pt-3">
        <h3 className="text-sm font-medium text-text">Trois types de scénario</h3>
        <ul className="flex flex-col gap-2 text-sm">
          {NATURE_LEGEND.map(({ nature, text }) => (
            <li key={nature} className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <DataBadge kind={natureBadgeOf(nature)} />
              <span className="text-text-muted">{text}</span>
            </li>
          ))}
        </ul>
      </div>
      {room.disclaimer !== undefined && (
        <p className="border-t border-border pt-3 text-xs text-text-muted">{room.disclaimer}</p>
      )}
    </section>
  );
}
