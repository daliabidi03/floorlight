import { CircleCheck, CirclePlay, FlaskConical, Lock, Play, RotateCcw } from "lucide-react";
import { Link } from "react-router";

import { scenarioImage } from "@/features/scenarios/utils/scenario-images";
import { formatNumber, formatRate } from "@/shared/i18n/format";
import type { GameLevelResponse } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import { ArchivePicture } from "@/shared/ui/ArchivePicture";
import { Button } from "@/shared/ui/Button";
import { DataBadge } from "@/shared/ui/DataBadge";
import { BriefText } from "@/shared/ui/BriefText";

import { natureBadgeOf } from "../utils/game-labels";
import {
  LEVEL_STATE_LABELS,
  type LevelState,
  levelStateOf,
  lockReasonOf,
} from "../utils/level-state";

const IMAGE_SIZE = 56;

/** L'état d'un niveau : une icône et un mot, jamais la couleur seule (WCAG 1.4.1). */
const STATE_STYLES: Record<LevelState, { icon: typeof Lock; className: string }> = {
  PASSED: { icon: CircleCheck, className: "border-gain/50 text-gain-text" },
  TRIED: { icon: RotateCcw, className: "border-warning/60 text-text" },
  OPEN: { icon: CirclePlay, className: "border-accent/60 text-accent-text" },
  LOCKED: { icon: Lock, className: "border-border text-text-muted" },
  DISABLED: { icon: Lock, className: "border-border text-text-muted" },
  TEST: { icon: FlaskConical, className: "border-info/60 text-text" },
};

function LevelStateChip({ state }: { state: LevelState }) {
  const { icon: Icon, className } = STATE_STYLES[state];
  return (
    <span
      className={classNames(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs whitespace-nowrap",
        className,
      )}
    >
      <Icon size={14} aria-hidden="true" />
      {state === "DISABLED"
        ? "Fermé pour l'instant par l'administration"
        : LEVEL_STATE_LABELS[state]}
    </span>
  );
}

/** Les places où se cotent les instruments d'une crise réelle (EXT-26), chacune un lien. */
function LevelPlaces({ level }: { level: GameLevelResponse }) {
  return (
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
  );
}

/** Un niveau fermé, en ligne compacte : il se lit, il ne se joue pas encore (EXT-239 § 5.6). */
function LockedLevelRow({
  level,
  state,
  isNextToOpen,
}: {
  level: GameLevelResponse;
  state: LevelState;
  isNextToOpen: boolean;
}) {
  return (
    <li
      data-audit-content=""
      className="flex flex-col gap-2 rounded-field border border-border/70 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-4 md:col-span-2"
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-0.5 w-7 shrink-0 text-right font-numeric text-sm text-text-muted"
        >
          {level.position}
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          {/* La bulle du résumé à côté du titre, pas sur une ligne à elle (EXT-243, jury) */}
          <div className="flex flex-wrap items-center gap-x-1.5">
            <h3 className="leading-snug font-medium text-text-muted">
              <span className="sr-only">Niveau {level.position} :</span> {level.title}
            </h3>
            <BriefText
              title={level.title}
              text={level.summary}
              className="text-sm text-text-muted"
            />
          </div>
          <dl className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs">
            <div className="flex gap-1.5">
              <dt className="text-text-muted">Perte maximale autorisée</dt>
              <dd className="font-numeric">{formatRate(level.maxDrawdown, 0)}</dd>
            </div>
            {level.places.length > 0 && <LevelPlaces level={level} />}
          </dl>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 pl-10 sm:justify-end sm:pl-0">
        <DataBadge kind={natureBadgeOf(level.nature)} />
        <LevelStateChip state={state} />
        {/* La raison à l'écran pour le prochain niveau à s'ouvrir ; pour les autres, son chapitre
            la dit déjà, et le lecteur d'écran la lit sur chaque ligne */}
        {state === "LOCKED" && (
          <span className={isNextToOpen ? "text-xs whitespace-nowrap text-text" : "sr-only"}>
            {lockReasonOf(level)}
          </span>
        )}
      </div>
    </li>
  );
}

/**
 * Un niveau (EXT-40, EXT-239 § 5.6) : son rang, sa vignette, sa nature (Fictif, Simulé, Historique
 * réel), la perte maximale annoncée au départ, les places de ses instruments pour une crise réelle
 * (EXT-26), son état pour ce joueur et l'action. Fermé, il tient en une ligne avec la raison réelle
 * de sa fermeture ; ouvert, c'est une carte avec son bouton (secondaire : le bouton principal de la
 * page est dans le bandeau de progression).
 */
export function LevelCard({
  level,
  isTester,
  isNextToOpen,
  isOnlyOpen,
  onStart,
  isStarting,
  isBusy,
}: {
  level: GameLevelResponse;
  isTester: boolean;
  /** Le premier niveau verrouillé, dans l'ordre : le prochain à s'ouvrir. */
  isNextToOpen: boolean;
  isOnlyOpen: boolean;
  onStart: () => void;
  isStarting: boolean;
  isBusy: boolean;
}) {
  const state = levelStateOf(level, isTester);
  if (!level.isOpen) {
    return <LockedLevelRow level={level} state={state} isNextToOpen={isNextToOpen} />;
  }
  return (
    <li
      data-audit-content=""
      className={classNames(
        "flex flex-col gap-3 rounded-card border bg-surface-1 p-4",
        isOnlyOpen &&
          "md:col-span-2 xl:[@media(max-height:800px)]:grid xl:[@media(max-height:800px)]:grid-cols-[minmax(0,1fr)_auto] xl:[@media(max-height:800px)]:items-center",
        level.isPassed ? "border-gain/40" : "border-border",
      )}
    >
      <div className="flex gap-3">
        <div className="shrink-0">
          <ArchivePicture slug={scenarioImage(level.scenarioCode)} size={IMAGE_SIZE} />
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <p aria-hidden="true" className="font-numeric text-xs text-text-muted">
            Niveau {level.position}
          </p>
          {/* La bulle du résumé à côté du titre, pas sur une ligne vide à elle (EXT-243, jury) */}
          <div className="flex flex-wrap items-center gap-x-1.5">
            <h3 className="leading-snug font-medium text-text">
              <span className="sr-only">Niveau {level.position} :</span> {level.title}
            </h3>
            <BriefText
              title={level.title}
              text={level.summary}
              className="text-sm text-text-muted"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <DataBadge kind={natureBadgeOf(level.nature)} />
            <LevelStateChip state={state} />
          </div>
        </div>
      </div>
      <dl
        className={classNames(
          "flex flex-wrap gap-x-5 gap-y-1 text-sm",
          isOnlyOpen && "xl:[@media(max-height:800px)]:col-start-1",
        )}
      >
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
        {level.places.length > 0 && <LevelPlaces level={level} />}
      </dl>
      <div
        className={classNames(
          "mt-auto pt-1",
          isOnlyOpen &&
            "xl:[@media(max-height:800px)]:col-start-2 xl:[@media(max-height:800px)]:row-span-2 xl:[@media(max-height:800px)]:row-start-1 xl:[@media(max-height:800px)]:m-0",
        )}
      >
        <Button
          variant="secondary"
          size="sm"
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
    </li>
  );
}
