import { Trophy } from "lucide-react";
import { Link } from "react-router";

import { useGameRoomLeaderboard } from "@/features/arena/hooks/useGameRoomLeaderboard";
import { formatNumber } from "@/shared/i18n/format";
import { Skeleton } from "@/shared/ui/Skeleton";

import { GAME_ROOM_LEADERBOARD_PATH } from "../utils/game-room-paths";

const TOP_SHOWN = 3;

/**
 * Classement et progression personnelle (EXT-239 § 5.1, zone 4) : mon rang tel que core-api le
 * donne, les trois premiers, et le classement complet dans l'Arène. Le mode test n'y figure jamais.
 */
export function GameRoomStanding({ isTester }: { isTester: boolean }) {
  const { leaderboard, isLoading, error } = useGameRoomLeaderboard();
  return (
    <section
      aria-labelledby="classement-salle"
      className="flex flex-col gap-3 rounded-card border border-border bg-surface-1 p-5"
    >
      <h2
        id="classement-salle"
        className="flex items-center gap-2 text-base font-semibold text-text"
      >
        <Trophy size={18} aria-hidden="true" className="text-accent-text" />
        Mon classement
      </h2>
      {isLoading && <Skeleton className="h-24 w-full" />}
      {error !== null && leaderboard === null && (
        <p className="text-sm text-text-muted">Le classement ne répond pas pour l'instant.</p>
      )}
      {leaderboard !== null && (
        <>
          <p className="text-sm text-text">
            {isTester
              ? "Mode test : vos parties ne sont pas classées."
              : leaderboard.me === null
                ? "Pas encore classé : réussissez un niveau pour entrer au classement."
                : `Rang ${String(leaderboard.me.rank)} sur ${String(leaderboard.playerCount)}, score ${formatNumber(leaderboard.me.score, 0)}.`}
          </p>
          {leaderboard.top.length > 0 && (
            <ol aria-label="Les trois premiers" className="flex flex-col gap-1 text-sm">
              {leaderboard.top.slice(0, TOP_SHOWN).map((standing) => (
                <li key={standing.rank} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-text">
                    <span className="font-numeric text-text-muted">{standing.rank}.</span>{" "}
                    {standing.displayName}
                    {standing.isMe ? " (vous)" : ""}
                  </span>
                  <span className="shrink-0 font-numeric text-text-muted">
                    {formatNumber(standing.score, 0)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
      <Link
        to={GAME_ROOM_LEADERBOARD_PATH}
        className="w-fit text-sm text-accent-text underline-offset-4 hover:underline"
      >
        Voir le classement complet
      </Link>
    </section>
  );
}
