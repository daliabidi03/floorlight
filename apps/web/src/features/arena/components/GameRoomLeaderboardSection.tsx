import { Gamepad2 } from "lucide-react";

import { formatDateTime, formatNumber } from "@/shared/i18n/format";
import type { GameRoomStandingResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useGameRoomLeaderboard } from "../hooks/useGameRoomLeaderboard";
import { rankText } from "../utils/competition-text";

const GAME_ROOM_PATH = "/game-room";

/** Une ligne et sa place dans la liste : deux joueurs à égalité partagent leur rang. */
type Line = GameRoomStandingResponse & { order: number };

function playerText(line: GameRoomStandingResponse): string {
  // « Trader (démo), vous » : jamais deux parenthèses de suite (jury, EXT-242)
  return line.isMe ? `${line.displayName}, vous` : line.displayName;
}

/**
 * Le classement de la Salle des jeux dans l'Arène (EXT-40) : le meilleur score de chaque niveau
 * réussi, additionnés ; à égalité, le plus de niveaux réussis. Ma ligne, même loin des premiers.
 */
export function GameRoomLeaderboardSection() {
  const { leaderboard, isLoading, error, retry } = useGameRoomLeaderboard();
  if (error !== null && leaderboard === null) {
    return <ErrorState message={toProblem(error).detail} onRetry={retry} />;
  }
  if (isLoading || leaderboard === null) {
    return <Skeleton className="h-72 w-full" />;
  }
  const me = leaderboard.me;
  const isMeListed = leaderboard.top.some((line) => line.isMe);
  const lines: Line[] = leaderboard.top.map((line, order) => ({ ...line, order }));
  return (
    <Card
      title="Classement de la Salle des jeux"
      description={`Le meilleur score de chaque niveau réussi, additionnés ; à égalité, le plus de niveaux réussis. Lu le ${formatDateTime(leaderboard.asOf)}.`}
      actions={
        <ButtonLink
          to={GAME_ROOM_PATH}
          variant="secondary"
          icon={<Gamepad2 size={16} aria-hidden="true" />}
        >
          Salle des jeux
        </ButtonLink>
      }
    >
      <div className="flex flex-col gap-4">
        {me !== null && !isMeListed && (
          <p className="text-sm">
            Votre rang : <strong>{rankText(me.rank)}</strong> sur{" "}
            {formatNumber(leaderboard.playerCount, 0)}, {formatNumber(me.score, 0)} points.
          </p>
        )}
        <DataTable<Line>
          caption="Classement de la Salle des jeux"
          rows={lines}
          getRowId={(line) => String(line.order)}
          csvFileName="classement-salle-des-jeux.csv"
          emptyState={
            <EmptyState
              title="Personne n'a encore réussi de niveau"
              description="Le classement se remplit au premier niveau réussi : chacun y apparaît sous son nom d'affichage."
              action={
                <ButtonLink to={GAME_ROOM_PATH} icon={<Gamepad2 size={16} aria-hidden="true" />}>
                  Jouer le premier niveau
                </ButtonLink>
              }
            />
          }
          columns={[
            {
              key: "rank",
              header: "Rang",
              render: (line) => rankText(line.rank),
              sortValue: (line) => line.rank,
              csvValue: (line) => String(line.rank),
            },
            {
              key: "player",
              header: "Joueur",
              render: (line) =>
                line.isMe ? <strong>{playerText(line)}</strong> : playerText(line),
              sortValue: (line) => line.displayName,
              csvValue: (line) => playerText(line),
            },
            {
              key: "score",
              header: "Score",
              isNumeric: true,
              render: (line) => formatNumber(line.score, 0),
              sortValue: (line) => line.score,
              csvValue: (line) => String(line.score),
            },
            {
              key: "passedLevels",
              header: "Niveaux réussis",
              isNumeric: true,
              render: (line) => formatNumber(line.passedLevels, 0),
              sortValue: (line) => line.passedLevels,
              csvValue: (line) => String(line.passedLevels),
            },
          ]}
        />
      </div>
    </Card>
  );
}
