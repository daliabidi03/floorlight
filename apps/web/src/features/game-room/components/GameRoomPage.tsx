import { Compass, Gamepad2, Trophy } from "lucide-react";
import { useSearchParams } from "react-router";

import { toProblem } from "@/shared/lib/api/problem";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";
import { WorkspaceHeader } from "@/shared/ui/WorkspaceHeader";

import { useGameRoom } from "../hooks/useGameRoom";
import { useStartGameRun } from "../hooks/useStartGameRun";
import { GAME_ROOM_LEADERBOARD_PATH, PLACEMENT_PATH } from "../utils/game-room-paths";
import { currentChapterNumberOf, isNewPlayer, nextLevelToPlay } from "../utils/level-state";
import { ChapterSection } from "./ChapterSection";
import { GameBriefingModal } from "./GameBriefingModal";
import { GameRoomProgress } from "./GameRoomProgress";
import { GameRoomRules } from "./GameRoomRules";
import { GameRoomStanding } from "./GameRoomStanding";
import { PlacementInvite } from "./PlacementInvite";

const SKELETON_CHAPTERS = 2;

/**
 * La Salle des jeux (EXT-37 à EXT-41, EXT-239 § 5) : cinq chapitres de difficulté croissante, vingt
 * niveaux. Des crises réelles rejouées, des crises simulées, des mondes inventés : chacun dit sa
 * nature. En haut, ma progression ; à côté des chapitres, les règles et mon classement.
 */
export function GameRoomPage() {
  const { room, isLoading, error, retry } = useGameRoom();
  const starting = useStartGameRun();
  // Le briefing du niveau choisi (EXT-152) vit dans l'adresse : « Niveau suivant » y mène aussi
  const [params, setParams] = useSearchParams();
  const briefedCode = params.get("niveau");
  // Le prochain niveau à s'ouvrir, dans l'ordre : le premier fermé qui n'est pas désactivé
  const nextToOpenCode =
    room?.chapters
      .flatMap((chapter) => chapter.levels)
      .find((level) => !level.isOpen && level.isEnabled)?.code ?? null;
  const currentChapter =
    room === null
      ? null
      : (nextLevelToPlay(room)?.chapter ?? currentChapterNumberOf(room.chapters));
  const isInvited = room !== null && isNewPlayer(room);
  const briefed = room?.chapters
    .flatMap((chapter) => chapter.levels)
    .find((level) => level.code === briefedCode && level.isOpen);
  return (
    <div className="flex flex-col gap-6">
      <WorkspaceHeader
        trail={[{ label: "Formation" }, { label: "Salle des jeux" }]}
        icon={<Gamepad2 size={30} />}
        iconTone="info"
        title="Salle des jeux"
        description="Entraînez-vous sur des scénarios de marché en temps accéléré : finissez chaque niveau en gain, sans dépasser la perte annoncée."
        badges={
          <span className="rounded-full border border-border px-2.5 py-0.5 text-xs text-text-muted">
            Simulation éducative
          </span>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            {room !== null && !isInvited && (
              <ButtonLink
                to={PLACEMENT_PATH}
                variant="secondary"
                size="sm"
                icon={<Compass size={16} aria-hidden="true" />}
              >
                Test de niveau
              </ButtonLink>
            )}
            <ButtonLink
              to={GAME_ROOM_LEADERBOARD_PATH}
              variant="secondary"
              size="sm"
              icon={<Trophy size={16} aria-hidden="true" />}
            >
              Classement
            </ButtonLink>
          </div>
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
          {isInvited && <PlacementInvite />}
          {/* La progression et le niveau à jouer : l'objet principal (EXT-243, partie C) */}
          <div className="min-w-0" data-primary>
            <GameRoomProgress
              room={room}
              isInvited={isInvited}
              onPlay={(code) => {
                setParams({ niveau: code });
              }}
            />
          </div>
          {/* Les chapitres d'abord, puis les règles et le classement ; sur grand écran, les
              chapitres à gauche, les règles et le classement à droite. Les règles d'un niveau se
              relisent aussi dans son briefing, avant chaque partie */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_20rem] xl:grid-rows-[auto_1fr]">
            <div className="flex min-w-0 flex-col gap-4 xl:col-start-1 xl:row-span-2 xl:row-start-1">
              {room.chapters.map((chapter) => (
                <ChapterSection
                  key={chapter.number}
                  chapter={chapter}
                  isTester={room.isTester}
                  nextToOpenCode={nextToOpenCode}
                  startingCode={starting.startingCode}
                  onStart={(code) => {
                    setParams({ niveau: code });
                  }}
                  isInitiallyOpen={chapter.number === currentChapter}
                />
              ))}
            </div>
            <div className="xl:col-start-2 xl:row-start-1">
              <GameRoomRules room={room} />
            </div>
            <div className="xl:col-start-2 xl:row-start-2 xl:self-start">
              <GameRoomStanding isTester={room.isTester} />
            </div>
          </div>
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
