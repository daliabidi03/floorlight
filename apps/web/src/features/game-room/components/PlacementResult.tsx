import { CircleCheck, CircleDashed, Play } from "lucide-react";
import { useEffect, useRef } from "react";

import { countOf } from "@/shared/i18n/format";
import type { PlacementCorrectionResponse } from "@/shared/lib/api/generated/market-engine";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useGameRoom } from "../hooks/useGameRoom";
import { GAME_ROOM_PATH, levelBriefingPath } from "../utils/game-room-paths";
import { nextLevelToPlay } from "../utils/level-state";
import { PlacementAnswers } from "./PlacementAnswers";

/** Pourquoi ce départ, en une phrase : le meilleur essai compte, et une réussite va plus loin. */
function reasonOf(correction: PlacementCorrectionResponse, isAlreadyFurther: boolean): string {
  if (isAlreadyFurther) {
    return "Vos niveaux réussis vous ont déjà mené plus loin que ce test.";
  }
  const { placement, attemptChapter } = correction;
  if (placement !== null && placement.startChapter > attemptChapter) {
    return "Vous gardez votre meilleur départ : un nouveau test ne le baisse jamais.";
  }
  return attemptChapter === 1
    ? "Le premier chapitre pose les bases, à votre rythme."
    : "Les niveaux d'avant restent ouverts : les réussir rapporte aussi des points.";
}

/**
 * Le résultat du test de niveau (EXT-249) : le niveau à jouer d'abord, puis chaque chapitre vérifié,
 * enfin la correction, repliée.
 */
export function PlacementResult({ correction }: { correction: PlacementCorrectionResponse }) {
  const { room, isLoading } = useGameRoom();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
  }, [isLoading]);
  if (isLoading) {
    return <Skeleton className="h-80 w-full max-w-3xl" />;
  }
  const { placement } = correction;
  const rule = correction.blocks[0];
  const next = room === null ? null : nextLevelToPlay(room);
  const start =
    next ??
    (placement === null
      ? null
      : {
          code: placement.startLevelCode,
          position: placement.startLevelPosition,
          title: placement.startLevelTitle,
        });
  const isAlreadyFurther =
    placement !== null && next !== null && next.position > placement.startLevelPosition;
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <section
        aria-labelledby="depart"
        className="flex flex-col gap-4 rounded-card border border-accent/40 bg-surface-1 p-5 sm:p-6"
      >
        <div className="flex flex-col gap-1">
          <h2 id="depart" ref={title} tabIndex={-1} className="text-xl text-text outline-none">
            {start === null
              ? "Votre test est corrigé"
              : `${isAlreadyFurther ? "Continuez" : "Commencez"} au niveau ${String(start.position)} : ${start.title}`}
          </h2>
          <p className="text-text-muted">{reasonOf(correction, isAlreadyFurther)}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {start !== null && (
            <ButtonLink
              to={levelBriefingPath(start.code)}
              icon={<Play size={16} aria-hidden="true" />}
            >
              Jouer le niveau {start.position}
            </ButtonLink>
          )}
          <ButtonLink to={GAME_ROOM_PATH} variant="secondary">
            Voir tous les niveaux
          </ButtonLink>
        </div>
      </section>
      <section
        aria-labelledby="chapitres-verifies"
        className="flex flex-col gap-3 rounded-card border border-border bg-surface-1 p-5 sm:p-6"
      >
        <h2 id="chapitres-verifies" className="text-lg font-semibold text-text">
          {countOf(correction.correctCount, "bonne réponse", "bonnes réponses")} sur{" "}
          {correction.questionCount}
        </h2>
        <ul className="flex flex-col divide-y divide-border">
          {correction.blocks.map((block) => {
            const Icon = block.isValidated ? CircleCheck : CircleDashed;
            return (
              <li
                key={block.chapter}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5"
              >
                <Icon
                  size={18}
                  aria-hidden="true"
                  className={block.isValidated ? "text-gain-text" : "text-text-muted"}
                />
                <span className="flex-1 text-text">
                  Chapitre {block.chapter} : {block.title}
                </span>
                <span className="text-sm text-text-muted">
                  {block.correct} sur {block.total}, {block.isValidated ? "acquis" : "à revoir"}
                </span>
              </li>
            );
          })}
        </ul>
        {rule !== undefined && (
          <p className="text-sm text-text-muted">
            Un chapitre est acquis avec {countOf(rule.required, "bonne réponse", "bonnes réponses")}{" "}
            sur {rule.total}. Le départ suit le dernier chapitre acquis dans l&apos;ordre.
          </p>
        )}
      </section>
      <FoldedPanel title="Voir la correction">
        <PlacementAnswers answers={correction.answers} />
      </FoldedPanel>
    </div>
  );
}
