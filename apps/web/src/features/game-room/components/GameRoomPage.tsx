import { Trophy } from "lucide-react";
import { useSearchParams } from "react-router";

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
import { GameBriefingModal } from "./GameBriefingModal";
import { LevelCard } from "./LevelCard";

const SKELETON_CHAPTERS = 2;

/**
 * La Salle des jeux (EXT-37 à EXT-41) : cinq chapitres de difficulté croissante, vingt niveaux.
 * Des crises réelles rejouées, des crises simulées, des mondes inventés : chacun dit sa nature.
 */
export function GameRoomPage() {
  const { room, isLoading, error, retry } = useGameRoom();
  const starting = useStartGameRun();
  // Le briefing du niveau choisi (EXT-152) vit dans l'adresse : « Niveau suivant » y mène aussi
  const [params, setParams] = useSearchParams();
  const briefedCode = params.get("niveau");
  const briefed = room?.chapters
    .flatMap((chapter) => chapter.levels)
    .find((level) => level.code === briefedCode && level.isOpen);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Salle des jeux"
        description="Finissez chaque niveau en gain, sans dépasser la perte annoncée."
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
      {room?.isTester === true && (
        <Notice tone="info" title="Mode test de l'administration">
          Tous les chapitres et tous les niveaux sont ouverts pour les essayer. Vos parties ne
          comptent jamais dans le classement.
        </Notice>
      )}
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
            <Card
              key={chapter.number}
              title={`Chapitre ${String(chapter.number)} : ${chapter.title}`}
              description={chapter.summary}
            >
              <ol>
                {chapter.levels.map((level) => (
                  <LevelCard
                    key={level.code}
                    level={level}
                    onStart={() => {
                      setParams({ niveau: level.code });
                    }}
                    isStarting={starting.startingCode === level.code}
                    isBusy={starting.startingCode !== null}
                  />
                ))}
              </ol>
            </Card>
          ))}
          <p className="text-sm text-text-muted">{room.disclaimer}</p>
          {briefed !== undefined && (
            <GameBriefingModal
              key={briefed.code}
              level={briefed}
              isStarting={starting.startingCode === briefed.code}
              onClose={() => {
                setParams({});
              }}
              onStart={(minutes) => {
                starting.start(briefed.code, minutes);
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
