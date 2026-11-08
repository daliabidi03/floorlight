import { CircleCheck, Lock, Play, RotateCcw } from "lucide-react";
import { Link } from "react-router";

import { formatNumber, formatRate } from "@/shared/i18n/format";
import type { GameLevelResponse } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import { Button } from "@/shared/ui/Button";
import { DataBadge } from "@/shared/ui/DataBadge";

import { natureBadgeOf } from "../utils/game-labels";

/**
 * Un niveau (EXT-40) : son rang dans l'ordre, sa nature, la perte maximale annoncée au départ ;
 * fermé tant que le précédent n'est pas réussi, avec son meilleur score une fois réussi.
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
      className={classNames(
        "flex h-full flex-col gap-3 rounded-card border p-4",
        isLocked ? "border-border bg-transparent" : "border-border bg-surface",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          aria-hidden="true"
          className={classNames(
            "inline-flex size-8 shrink-0 items-center justify-center rounded-full border font-numeric text-sm",
            level.isPassed ? "border-gain bg-gain/10 text-gain-text" : "border-border text-text",
          )}
        >
          {level.position}
        </span>
        <DataBadge kind={natureBadgeOf(level.nature)} />
      </div>
      <div>
        <h3 className={classNames("font-medium", isLocked ? "text-text-muted" : "text-text")}>
          <span className="sr-only">Niveau {level.position} :</span> {level.title}
        </h3>
        <p className="mt-1 text-sm text-text-muted">{level.summary}</p>
        {level.places.length > 0 && (
          <p className="mt-2 text-sm text-text-muted">
            Cotés à{" "}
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
          </p>
        )}
      </div>
      <dl className="mt-auto grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 text-sm">
        <dt className="text-text-muted">Perte maximale autorisée</dt>
        <dd className="text-right font-numeric">{formatRate(level.maxDrawdown, 0)}</dd>
        {level.bestScore !== null && (
          <>
            <dt className="text-text-muted">Meilleur score</dt>
            <dd className="text-right font-numeric">{formatNumber(level.bestScore, 0)}</dd>
          </>
        )}
        {level.attempts > 0 && (
          <>
            <dt className="text-text-muted">Parties jouées</dt>
            <dd className="text-right font-numeric">{formatNumber(level.attempts, 0)}</dd>
          </>
        )}
      </dl>
      {isLocked ? (
        <p className="flex items-center gap-2 text-sm text-text-muted">
          <Lock size={16} aria-hidden="true" className="shrink-0" />
          S'ouvre quand le niveau précédent est réussi.
        </p>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {level.isPassed ? (
            <p className="flex items-center gap-2 text-sm text-gain-text">
              <CircleCheck size={16} aria-hidden="true" className="shrink-0" />
              Réussi
            </p>
          ) : (
            <span />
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
        </div>
      )}
    </li>
  );
}
