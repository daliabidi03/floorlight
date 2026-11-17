import { useEffect, useEffectEvent, useState } from "react";

import type { ScenarioRunResponse } from "@/shared/lib/api/generated/market-engine";

import { CHOSEN_SPEED, type ClockSpeed, clockSeconds, DEFAULT_SPEED } from "../utils/time-controls";

const MS_PER_SECOND = 1000;

interface AutoPlayInput {
  run: ScenarioRunResponse;
  isMoving: boolean;
  /** Un coup a été refusé : la lecture s'arrête, l'écran dit pourquoi. */
  hasProblem: boolean;
  advance: (sessions: number) => void;
  /** Le rythme de la durée choisie (EXT-153) ; la lecture part à ce rythme. */
  chosenSeconds?: number | null;
}

/**
 * Le temps compressé (EXT-82) : une séance jouée à chaque pas, à la vitesse choisie, jamais
 * pendant un coup en cours. La lecture se met en pause d'elle-même quand une phase commence (lire
 * ce qui s'est passé et pourquoi), à la fin de la partie, ou si un coup est refusé.
 */
export function useAutoPlay({
  run,
  isMoving,
  hasProblem,
  advance,
  chosenSeconds = null,
}: AutoPlayInput) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<ClockSpeed>(
    chosenSeconds === null ? DEFAULT_SPEED : CHOSEN_SPEED,
  );
  // Les phases déjà vues quand la lecture a repris : une phase de plus la met en pause
  const [phasesSeen, setPhasesSeen] = useState(run.phases.length);
  const isFinished = run.status === "FINISHED";
  const isNewPhase = run.phases.length > phasesSeen;
  const isRunning = isPlaying && !isNewPhase && !isFinished && !hasProblem;
  const playNextSession = useEffectEvent(() => {
    advance(1);
  });

  useEffect(() => {
    if (!isRunning || isMoving) {
      return undefined;
    }
    const timer = window.setTimeout(
      playNextSession,
      clockSeconds(speed, chosenSeconds) * MS_PER_SECOND,
    );
    return () => {
      window.clearTimeout(timer);
    };
  }, [isRunning, isMoving, speed, chosenSeconds, run.step]);

  return {
    speed,
    setSpeed,
    isRunning,
    /** La lecture attend : une nouvelle phase vient de commencer. */
    isPausedForPhase: isPlaying && isNewPhase && !isFinished,
    play: () => {
      setPhasesSeen(run.phases.length);
      setIsPlaying(true);
      // Après un coup refusé, la séance suivante se joue tout de suite : elle efface l'erreur
      if (hasProblem) {
        advance(1);
      }
    },
    pause: () => {
      setIsPlaying(false);
    },
  };
}
