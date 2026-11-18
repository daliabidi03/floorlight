import { ArrowRight, RotateCcw } from "lucide-react";

import { formatNumber, formatPercent, formatRate } from "@/shared/i18n/format";
import type { GameRunResponse } from "@/shared/lib/api/generated/market-engine";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { Notice } from "@/shared/ui/Notice";

import { PASSED } from "../utils/game-labels";

/** La Salle des jeux, briefing du niveau ouvert. */
function briefingPath(levelCode: string): string {
  return `/game-room?niveau=${encodeURIComponent(levelCode)}`;
}

/**
 * Le rapport de fin de niveau (EXT-41) : réussi ou non, et pourquoi ; ce qui s'est passé, puis ce
 * qui aurait pu être mieux fait, chaque phrase calculée à partir de la partie par market-engine.
 */
export function LevelReportCard({ run }: { run: GameRunResponse }) {
  const isPassed = run.status === PASSED;
  const nextLevelCode = run.nextLevelCode ?? null;
  return (
    <Card title={isPassed ? "Niveau réussi" : "Niveau manqué"}>
      <div className="flex flex-col gap-6">
        <Notice
          tone={isPassed ? "success" : "warning"}
          title={isPassed ? "Le niveau suivant est ouvert" : "Pour réussir ce niveau"}
        >
          {isPassed
            ? "Vous finissez en gain sans dépasser la perte autorisée."
            : `Finir en gain, sans perdre plus de ${formatRate(run.maxDrawdownAllowed, 0)} depuis le plus haut.`}
        </Notice>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-sm text-text-muted">Résultat</dt>
            <dd className="font-numeric text-2xl">
              {run.finalReturn === null ? "—" : formatPercent(run.finalReturn)}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-text-muted">Perte maximale depuis le plus haut</dt>
            <dd className="font-numeric text-2xl">
              {run.maxDrawdown === null ? "—" : formatRate(run.maxDrawdown, 1)}
              <span className="ml-2 text-sm text-text-muted">
                sur {formatRate(run.maxDrawdownAllowed, 0)} autorisés
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-sm text-text-muted">Score</dt>
            <dd className="font-numeric text-2xl">
              {run.score === null ? "—" : formatNumber(run.score, 0)}
            </dd>
          </div>
        </dl>
        <p className="text-sm text-text-muted">
          {run.orders === undefined || run.orders === 0
            ? "Aucun ordre passé"
            : `${formatNumber(run.orders, 0)} ${run.orders > 1 ? "ordres passés" : "ordre passé"}`}
          {run.durationMinutes === undefined || run.durationMinutes === null
            ? ""
            : `, en une partie de ${String(run.durationMinutes)} minutes`}
          .
        </p>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section aria-labelledby="ce-qui-s-est-passe">
            <h3 id="ce-qui-s-est-passe" className="font-medium text-text">
              Ce qui s'est passé et pourquoi
            </h3>
            <ul className="mt-2 flex list-disc flex-col gap-2 pl-5 text-sm">
              {run.happened.map((sentence) => (
                <li key={sentence}>{sentence}</li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="ce-qui-aurait-pu-etre-mieux">
            <h3 id="ce-qui-aurait-pu-etre-mieux" className="font-medium text-text">
              Ce que vous auriez pu mieux faire
            </h3>
            <ul className="mt-2 flex list-disc flex-col gap-2 pl-5 text-sm">
              {run.better.map((sentence) => (
                <li key={sentence}>{sentence}</li>
              ))}
            </ul>
          </section>
        </div>
        {(run.lesson ?? null) !== null && (
          <section aria-labelledby="la-lecon" className="flex flex-col gap-1">
            <h3 id="la-lecon" className="font-medium text-text">
              La leçon de ce niveau
            </h3>
            <p className="text-sm">{run.lesson}</p>
            {(run.inspiration ?? null) !== null && (
              <p className="text-sm text-text-muted">{run.inspiration}</p>
            )}
          </section>
        )}
        <div className="flex flex-wrap gap-2">
          {/* Chaque partie commence par son briefing (EXT-152) */}
          {isPassed && nextLevelCode !== null && (
            <ButtonLink
              to={briefingPath(nextLevelCode)}
              icon={<ArrowRight size={16} aria-hidden="true" />}
            >
              Niveau suivant
            </ButtonLink>
          )}
          <ButtonLink
            to={briefingPath(run.levelCode)}
            variant={isPassed ? "secondary" : "primary"}
            icon={<RotateCcw size={16} aria-hidden="true" />}
          >
            Rejouer ce niveau
          </ButtonLink>
        </div>
        {run.disclaimer !== undefined && (
          <p className="text-sm text-text-muted">{run.disclaimer}</p>
        )}
      </div>
    </Card>
  );
}
