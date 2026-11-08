import { Trophy } from "lucide-react";

import { formatNumber } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useGameRoom } from "../hooks/useGameRoom";
import { useStartGameRun } from "../hooks/useStartGameRun";
import { GAME_ROOM_LEADERBOARD_PATH } from "../utils/game-room-paths";
import { LevelCard } from "./LevelCard";

const SKELETON_CHAPTERS = 2;

/**
 * La Salle des jeux (EXT-37 à EXT-41) : cinq chapitres de difficulté croissante, vingt niveaux.
 * Des crises réelles rejouées, des crises simulées, des mondes inventés : chacun dit sa nature.
 */
export function GameRoomPage() {
  const { room, isLoading, error, retry } = useGameRoom();
  const starting = useStartGameRun();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Salle des jeux"
        description="Des crises réelles rejouées et des mondes inventés, en cinq chapitres. Finissez chaque niveau en gain sans dépasser la perte annoncée : le suivant s'ouvre."
        actions={
          <ButtonLink
            to={GAME_ROOM_LEADERBOARD_PATH}
            variant="secondary"
            icon={<Trophy size={16} aria-hidden="true" />}
          >
            Classement
          </ButtonLink>
        }
      />
      {starting.problem !== null && (
        <Notice tone="warning" title="Niveau non ouvert">
          {starting.problem}
        </Notice>
      )}
      {error !== null && room === null && (
        <ErrorState message={toProblem(error).detail} onRetry={retry} />
      )}
      {isLoading && (
        <div aria-busy="true" className="flex flex-col gap-6">
          <Skeleton className="h-24 w-full" />
          {Array.from({ length: SKELETON_CHAPTERS }, (_, index) => (
            <Skeleton key={index} className="h-72 w-full" />
          ))}
        </div>
      )}
      {room !== null && (
        <>
          <Card>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-sm text-text-muted">Score cumulé</dt>
                <dd className="font-numeric text-2xl">{formatNumber(room.totalScore, 0)}</dd>
              </div>
              <div>
                <dt className="text-sm text-text-muted">Niveaux réussis</dt>
                <dd className="font-numeric text-2xl">
                  {formatNumber(room.passedLevels, 0)} sur {formatNumber(room.levelCount, 0)}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-text-muted">Pour réussir un niveau</dt>
                <dd className="text-sm text-text">
                  Finir en gain, sans perdre plus que la perte annoncée depuis le plus haut.
                </dd>
              </div>
            </dl>
          </Card>
          {room.chapters.map((chapter) => (
            <section
              key={chapter.number}
              aria-labelledby={`chapitre-${String(chapter.number)}`}
              className="flex flex-col gap-4"
            >
              <header>
                <h2 id={`chapitre-${String(chapter.number)}`} className="text-xl text-text">
                  Chapitre {chapter.number} : {chapter.title}
                </h2>
                <p className="mt-1 max-w-3xl text-sm text-text-muted">{chapter.summary}</p>
              </header>
              <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {chapter.levels.map((level) => (
                  <LevelCard
                    key={level.code}
                    level={level}
                    onStart={() => {
                      starting.start(level.code);
                    }}
                    isStarting={starting.startingCode === level.code}
                    isBusy={starting.startingCode !== null}
                  />
                ))}
              </ol>
            </section>
          ))}
          <p className="text-sm text-text-muted">{room.disclaimer}</p>
        </>
      )}
    </div>
  );
}
