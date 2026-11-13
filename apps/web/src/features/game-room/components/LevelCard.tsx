import { CircleCheck, Lock, Play, RotateCcw } from "lucide-react";
import { Link } from "react-router";

import { formatNumber, formatRate } from "@/shared/i18n/format";
import type { GameLevelResponse } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import { Button } from "@/shared/ui/Button";
import { DataBadge } from "@/shared/ui/DataBadge";

import { scenarioImage } from "@/features/scenarios/utils/scenario-images";
import { ArchivePicture } from "@/shared/ui/ArchivePicture";

import { natureBadgeOf } from "../utils/game-labels";

const IMAGE_SIZE = 56;

/**
 * Un niveau, une ligne du chapitre (EXT-40) : son rang dans l'ordre, sa nature, la perte maximale
 * annoncée au départ, les places de ses instruments pour une crise réelle (EXT-26) ; fermé tant que
 * le précédent n'est pas réussi, avec son meilleur score une fois réussi.
 */
export function LevelCard({
  level,
  onStart,
  isStarting,
  isBusy,
}: {
  level: GameLevelResponse;
  onStart: () => void;
  isStarting: boolean;
  isBusy: boolean;
}) {
  const isLocked = !level.isOpen;
  return (
    <li
      data-audit-content=""
      className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-4 gap-y-3 border-t border-border py-4 first:border-t-0 first:pt-0 last:pb-0 md:grid-cols-[2rem_minmax(0,1fr)_auto]"
    >
      <span
        aria-hidden="true"
        className={classNames(
          "inline-flex size-8 items-center justify-center rounded-full border font-numeric text-sm",
          level.isPassed
            ? "border-gain bg-gain/10 text-gain-text"
            : isLocked
              ? "border-border text-text-muted"
              : "border-accent text-accent-text",
        )}
      >
        {level.position}
      </span>
      <div className="flex min-w-0 gap-4">
        <div className={classNames("hidden sm:block", isLocked && "opacity-60")}>
          <ArchivePicture slug={scenarioImage(level.scenarioCode)} size={IMAGE_SIZE} />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3 className={classNames("font-medium", isLocked ? "text-text-muted" : "text-text")}>
              <span className="sr-only">Niveau {level.position} :</span> {level.title}
            </h3>
            <DataBadge kind={natureBadgeOf(level.nature)} />
          </div>
          <p className="mt-1 max-w-prose text-sm text-text-muted">{level.summary}</p>
          <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <div className="flex gap-1.5">
              <dt className="text-text-muted">Perte maximale autorisée</dt>
              <dd className="font-numeric">{formatRate(level.maxDrawdown, 0)}</dd>
            </div>
            {level.bestScore !== null && (
              <div className="flex gap-1.5">
                <dt className="text-text-muted">Meilleur score</dt>
                <dd className="font-numeric">{formatNumber(level.bestScore, 0)}</dd>
              </div>
            )}
            {level.attempts > 0 && (
              <div className="flex gap-1.5">
                <dt className="text-text-muted">Parties</dt>
                <dd className="font-numeric">{formatNumber(level.attempts, 0)}</dd>
              </div>
            )}
            {level.places.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                <dt className="text-text-muted">Cotés à</dt>
                <dd>
                  {level.places.map((place, index) => (
                    <span key={place.mic}>
                      {index > 0 && ", "}
                      <Link
                        to={`/markets/places/${place.mic}`}
                        className="text-text underline decoration-border underline-offset-2 hover:text-accent-text"
                      >
                        {place.city}
                        <span className="sr-only"> ({place.name})</span>
                      </Link>
                    </span>
                  ))}
                </dd>
              </div>
            )}
          </dl>
        </div>
      </div>
      <div className="col-start-2 flex flex-wrap items-center gap-3 md:col-start-3 md:row-start-1 md:justify-end md:self-center">
        {isLocked ? (
          <p className="flex items-center gap-2 text-sm text-text-muted">
            <Lock size={16} aria-hidden="true" className="shrink-0" />
            {level.isEnabled ? (
              <>
                Fermé
                <span className="sr-only"> : s'ouvre quand le niveau précédent est réussi.</span>
              </>
            ) : (
              "Fermé pour l'instant par l'administration"
            )}
          </p>
        ) : (
          <>
            {level.isPassed && (
              <p className="flex items-center gap-2 text-sm text-gain-text">
                <CircleCheck size={16} aria-hidden="true" className="shrink-0" />
                Réussi
              </p>
            )}
            <Button
              variant={level.isPassed ? "secondary" : "primary"}
              onClick={onStart}
              disabled={isBusy}
              icon={
                level.isPassed ? (
                  <RotateCcw size={16} aria-hidden="true" />
                ) : (
                  <Play size={16} aria-hidden="true" />
                )
              }
            >
              {isStarting ? (
                "Préparation…"
              ) : (
                <>
                  {level.isPassed ? "Rejouer" : "Jouer"}{" "}
                  <span className="sr-only">
                    le niveau {level.position} : {level.title}
                  </span>
                </>
              )}
            </Button>
          </>
        )}
      </div>
    </li>
  );
}
