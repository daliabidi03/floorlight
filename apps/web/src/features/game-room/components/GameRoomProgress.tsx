import { Play } from "lucide-react";

import { formatNumber } from "@/shared/i18n/format";
import type { GameRoomResponse } from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";

import { finishedChaptersOf, nextLevelToPlay } from "../utils/level-state";

/**
 * Le bandeau de progression (EXT-239 § 5.3) : score cumulé, niveaux réussis avec leur barre,
 * chapitres terminés, le mode test quand il est actif, et le seul bouton principal de la page : le
 * prochain niveau à jouer (le premier ouvert et pas encore réussi). Tout vient de market-engine.
 */
export function GameRoomProgress({
  room,
  isInvited,
  onPlay,
}: {
  room: GameRoomResponse;
  /** Le test de niveau est proposé juste au-dessus : son bouton est alors le principal. */
  isInvited: boolean;
  onPlay: (code: string) => void;
}) {
  const share = room.levelCount === 0 ? 0 : (room.passedLevels / room.levelCount) * 100;
  const next = nextLevelToPlay(room);
  const isFirstGame = room.passedLevels === 0 && next !== null && next.attempts === 0;
  return (
    // Le bouton passe à côté des chiffres seulement s'il y a la place (requête de conteneur) :
    // à 1 024 px, il recouvrait « Chapitres terminés » (relecture, itération 2)
    <section aria-label="Ma progression dans la Salle des jeux" className="@container">
      <div className="flex flex-col gap-4 rounded-card border border-border bg-surface-1 p-4 sm:p-5 @min-[60rem]:flex-row @min-[60rem]:items-center @min-[60rem]:justify-between">
        <div className="flex flex-col gap-3">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 sm:gap-x-8">
            <div className="flex flex-col gap-1">
              <dt className="text-sm text-text-muted">Score cumulé</dt>
              <dd className="font-numeric text-xl whitespace-nowrap text-text sm:text-2xl">
                {formatNumber(room.totalScore, 0)}
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-sm whitespace-nowrap text-text-muted">Niveaux réussis</dt>
              <dd className="flex flex-col gap-1.5">
                <span className="font-numeric text-xl whitespace-nowrap text-text sm:text-2xl">
                  {formatNumber(room.passedLevels, 0)} sur {formatNumber(room.levelCount, 0)}
                </span>
                <span
                  role="progressbar"
                  aria-label="Niveaux réussis de la Salle des jeux"
                  aria-valuemin={0}
                  aria-valuemax={room.levelCount}
                  aria-valuenow={room.passedLevels}
                  aria-valuetext={`${String(room.passedLevels)} sur ${String(room.levelCount)}`}
                  className="block h-1.5 w-full min-w-16 overflow-hidden rounded-full bg-surface-2"
                >
                  <span
                    className="block h-full rounded-full bg-gain"
                    style={{ width: `${String(share)}%` }}
                  />
                </span>
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-sm whitespace-nowrap text-text-muted">Chapitres terminés</dt>
              <dd className="font-numeric text-xl whitespace-nowrap text-text sm:text-2xl">
                {formatNumber(finishedChaptersOf(room), 0)} sur{" "}
                {formatNumber(room.chapters.length, 0)}
              </dd>
            </div>
          </dl>
          <p className="text-xs text-text-muted">
            {room.isTester
              ? "En test : ces chiffres ne comptent pas au classement."
              : room.placement != null
                ? `Meilleurs scores additionnés. Départ au niveau ${String(room.placement.startLevelPosition)}, donné par votre test.`
                : "Meilleurs scores additionnés."}
          </p>
        </div>
        {next !== null && (
          <div className="flex flex-col items-start gap-1.5 @min-[60rem]:items-end">
            <p className="text-sm text-text-muted">
              Prochain : <span className="text-text">{next.title}</span>
            </p>
            <Button
              variant={isInvited ? "secondary" : "primary"}
              onClick={() => {
                onPlay(next.code);
              }}
              icon={<Play size={16} aria-hidden="true" />}
              className="whitespace-nowrap"
            >
              {isFirstGame ? (
                <>
                  Commencer le niveau {next.position}{" "}
                  <span className="sr-only">: {next.title}</span>
                </>
              ) : (
                <>
                  Continuer{" "}
                  <span className="sr-only">
                    au niveau {next.position} : {next.title}
                  </span>
                </>
              )}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
