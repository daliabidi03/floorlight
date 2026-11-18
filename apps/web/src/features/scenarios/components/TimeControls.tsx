import { FastForward, Pause, Play, StepForward } from "lucide-react";

import type { ScenarioRunResponse } from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";

import { useAutoPlay } from "../hooks/useAutoPlay";
import {
  CHOSEN_SPEED,
  type ClockSpeed,
  clockSeconds,
  compressionTextFor,
  durationText,
  PLAY_SPEEDS,
} from "../utils/time-controls";

interface TimeControlsProps {
  run: ScenarioRunResponse;
  isMoving: boolean;
  hasProblem: boolean;
  onAdvance: (sessions: number) => void;
  /** Le rythme de la durée choisie dans la Salle des jeux (EXT-153) ; aucun ailleurs. */
  chosenSeconds?: number | null;
}

const FIVE_SESSIONS = 5;

const SPEED_OPTIONS = PLAY_SPEEDS.map((speed) => ({
  value: speed.value,
  label: speed.label,
  accessibleName: `${speed.label} : une séance toutes les ${String(speed.secondsPerSession).replace(".", ",")} s`,
}));

/**
 * Le temps compressé (EXT-82) : lecture et pause, la vitesse, et ce qu'elle compresse. Une phase
 * qui commence met la lecture en pause ; la séance suivante se joue aussi à la main.
 */
export function TimeControls({
  run,
  isMoving,
  hasProblem,
  onAdvance,
  chosenSeconds = null,
}: TimeControlsProps) {
  const time = useAutoPlay({ run, isMoving, hasProblem, advance: onAdvance, chosenSeconds });
  const options: { value: ClockSpeed; label: string; accessibleName: string }[] =
    chosenSeconds === null
      ? SPEED_OPTIONS
      : [
          {
            value: CHOSEN_SPEED,
            label: "Durée choisie",
            accessibleName: `Durée choisie : ${durationText(run.sessionCount * chosenSeconds)} en tout`,
          },
          ...SPEED_OPTIONS,
        ];
  const status = time.isPausedForPhase
    ? `Pause : nouvelle phase, « ${run.phases.at(-1)?.title ?? ""} ». Lisez ce qui s'est passé, puis reprenez.`
    : time.isRunning
      ? "Lecture en cours."
      : "En pause.";
  return (
    <div className="flex flex-col gap-3" role="group" aria-label="Temps de la partie">
      <div className="flex flex-wrap items-center gap-3">
        {time.isRunning ? (
          <Button onClick={time.pause} icon={<Pause size={16} aria-hidden="true" />}>
            Pause
          </Button>
        ) : (
          <Button onClick={time.play} icon={<Play size={16} aria-hidden="true" />}>
            {time.isPausedForPhase ? "Reprendre" : "Lecture"}
          </Button>
        )}
        <Button
          variant="secondary"
          onClick={() => {
            onAdvance(1);
          }}
          disabled={isMoving || time.isRunning}
          icon={<StepForward size={16} aria-hidden="true" />}
        >
          Séance suivante
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            onAdvance(FIVE_SESSIONS);
          }}
          disabled={isMoving || time.isRunning}
          icon={<FastForward size={16} aria-hidden="true" />}
        >
          Jouer 5 séances
        </Button>
        <SegmentedControl<ClockSpeed>
          label="Vitesse"
          value={time.speed}
          options={options}
          onChange={time.setSpeed}
        />
      </div>
      <p className="text-sm text-text-muted">
        Temps compressé : {compressionTextFor(run, clockSeconds(time.speed, chosenSeconds))}. Vos
        ordres en attente s&apos;exécutent à l&apos;ouverture de la séance suivante.
      </p>
      <p role="status" aria-live="polite" className="text-sm font-medium text-text">
        {status}
      </p>
    </div>
  );
}
