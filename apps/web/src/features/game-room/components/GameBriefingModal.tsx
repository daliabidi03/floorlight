import { Play } from "lucide-react";
import { useState } from "react";

import { durationText } from "@/features/scenarios/utils/time-controls";
import { formatRate } from "@/shared/i18n/format";
import type {
  GameLevelResponse,
  StartGameRunRequestDurationMinutes,
} from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";

type Duration = NonNullable<StartGameRunRequestDurationMinutes>;

const DURATIONS: { value: `${Duration}`; label: string }[] = [
  { value: "15", label: "15 min" },
  { value: "20", label: "20 min" },
  { value: "25", label: "25 min" },
  { value: "30", label: "30 min" },
];
const REFERENCE_MINUTES = 15;
const MAX_SESSIONS = 60;
const SECONDS_PER_MINUTE = 60;

/** Les séances d'une partie de cette durée, comme market-engine les calcule (F-GAM-08). */
function sessionsFor(base: number, minutes: number, isReal: boolean): number {
  return isReal ? base : Math.min(MAX_SESSIONS, Math.round((base * minutes) / REFERENCE_MINUTES));
}

/**
 * Le briefing avant chaque partie (EXT-152) : le contexte, l'objectif, les règles, la perte
 * permise et ce qu'il faut surveiller ; puis la durée choisie (EXT-153). Rien de ce qui va arriver.
 */
export function GameBriefingModal({
  level,
  isStarting,
  onClose,
  onStart,
}: {
  level: GameLevelResponse;
  isStarting: boolean;
  onClose: () => void;
  onStart: (minutes: Duration) => void;
}) {
  const [duration, setDuration] = useState<`${Duration}`>("15");
  const briefing = level.briefing ?? null;
  const minutes = Number(duration) as Duration;
  const sessions =
    briefing === null ? null : sessionsFor(briefing.sessions, minutes, briefing.isReal);
  return (
    <Modal
      isWide
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
      title={`Briefing : ${level.title}`}
    >
      <div className="flex flex-col gap-5 text-sm">
        {briefing === null ? (
          <p className="text-text-muted">{level.summary}</p>
        ) : (
          <>
            <p className="text-text">{briefing.context}</p>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <dt className="font-medium text-text">Objectif</dt>
                <dd className="text-text-muted">{briefing.objective}</dd>
              </div>
              <div>
                <dt className="font-medium text-text">Perte permise</dt>
                <dd className="font-numeric text-text-muted">
                  {formatRate(briefing.allowedLoss, 0)} depuis le plus haut
                </dd>
              </div>
            </dl>
            <div className="flex flex-col gap-1">
              <h3 className="font-medium text-text">Les règles</h3>
              <ul className="flex list-disc flex-col gap-1 pl-5 text-text-muted">
                {briefing.rules.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="font-medium text-text">À surveiller</h3>
              <ul className="flex list-disc flex-col gap-1 pl-5 text-text-muted">
                {briefing.watch.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </>
        )}
        <div className="flex flex-col gap-2 border-t border-border pt-4">
          <SegmentedControl<`${Duration}`>
            label="Durée de la partie"
            value={duration}
            options={DURATIONS}
            onChange={setDuration}
          />
          {sessions !== null && (
            <p className="text-text-muted">
              {briefing?.isReal === true
                ? `Crise réelle : ses ${String(sessions)} séances restent celles qui ont eu lieu ; l'horloge s'adapte.`
                : `${String(sessions)} séances, une toutes les ${durationText((minutes * SECONDS_PER_MINUTE) / sessions)}.`}
            </p>
          )}
        </div>
        <Button
          className="self-start"
          disabled={isStarting}
          icon={<Play size={16} aria-hidden="true" />}
          onClick={() => {
            onStart(minutes);
          }}
        >
          {isStarting ? "Préparation…" : "Commencer la partie"}
        </Button>
      </div>
    </Modal>
  );
}
