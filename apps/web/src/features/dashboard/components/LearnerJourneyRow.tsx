import { GlanceTile } from "@/features/profile/components/GlanceTile";
import { countOf, formatNumber } from "@/shared/i18n/format";

import { useLearnerJourney } from "../hooks/useLearnerJourney";

/** Ce que dit une tuile dont la lecture a échoué : le reste du tableau de bord reste utilisable. */
const UNAVAILABLE = "Indisponible pour le moment";

/** « 1er », « 2e » : le rang en toutes lettres françaises. */
function rankText(rank: number): string {
  return rank === 1 ? "1er" : `${String(rank)}e`;
}

/**
 * « Où en suis-je ? » (EXT-125) : l'Académie, la Salle des jeux et l'Arène de l'apprenant, chacune
 * en un chiffre et une ligne, chacune menant à son écran. Une tuile n'existe que si le rôle ouvre
 * son écran.
 */
export function LearnerJourneyRow() {
  const { academy, room, arena, canPlay, canCompete } = useLearnerJourney();
  return (
    <section aria-labelledby="ou-en-suis-je" className="flex flex-col gap-4">
      <h2 id="ou-en-suis-je" className="text-lg">
        Où en suis-je ?
      </h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <GlanceTile
          module="/academy"
          label="Académie"
          to={academy?.next?.to ?? "/academy"}
          value={
            academy === undefined
              ? null
              : academy === null
                ? "—"
                : `${formatNumber(academy.passed, 0)} / ${formatNumber(academy.total, 0)}`
          }
          detail={
            academy === null
              ? UNAVAILABLE
              : academy === undefined
                ? ""
                : academy.next === null
                  ? "Leçons validées : les trois parcours sont finis"
                  : `Leçons validées · prochaine : ${academy.next.title}`
          }
        />
        {canPlay && (
          <GlanceTile
            module="/game-room"
            label="Salle des jeux"
            to="/game-room"
            value={
              room === undefined ? null : room === null ? "—" : formatNumber(room.totalScore, 0)
            }
            detail={
              room === null
                ? UNAVAILABLE
                : room === undefined
                  ? ""
                  : `Points · ${countOf(room.passedLevels, "niveau réussi", "niveaux réussis")} sur ${formatNumber(room.levelCount, 0)}`
            }
          />
        )}
        {canCompete && (
          <GlanceTile
            module="/arena"
            label="Arène"
            to={
              arena?.mine != null
                ? `/arena/competitions/${arena.mine.id}`
                : arena?.joinable != null
                  ? `/arena/competitions/${arena.joinable.id}`
                  : "/arena"
            }
            value={
              arena === undefined || arena?.isRankPending === true
                ? null
                : arena?.rank != null
                  ? `${rankText(arena.rank.rank)} sur ${formatNumber(arena.rank.count, 0)}`
                  : "—"
            }
            detail={
              arena === null
                ? UNAVAILABLE
                : arena === undefined
                  ? ""
                  : arena.mine !== null
                    ? arena.mine.status === "RUNNING"
                      ? `Rang dans « ${arena.mine.title} »`
                      : `Inscrit à « ${arena.mine.title} », qui n'a pas commencé`
                    : arena.joinable !== null
                      ? `Pas encore inscrit : « ${arena.joinable.title} » est ouvert`
                      : "Aucun concours ouvert pour l'instant"
            }
          />
        )}
      </div>
    </section>
  );
}
