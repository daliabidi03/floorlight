import { profitRatio } from "@/features/portfolios/utils/performance";
import { formatNumber, formatPercent } from "@/shared/i18n/format";

import { type Figure, useProfileGlance } from "../hooks/useProfileGlance";
import { GlanceTile } from "./GlanceTile";

/** Ce que dit une tuile dont la lecture a échoué : le reste du profil reste utilisable. */
const UNAVAILABLE = "Indisponible pour le moment";

interface TileText {
  value: string | null;
  detail: string;
  tone?: "gain" | "loss" | "neutral";
  to?: string;
}

/** Le texte d'une tuile : un squelette pendant le chargement, « Indisponible » si la lecture a échoué. */
function textOf<T>(figure: Figure<T>, describe: (value: T) => TileText): TileText {
  if (figure.isLoading) {
    return { value: null, detail: "" };
  }
  return figure.value === null ? { value: "—", detail: UNAVAILABLE } : describe(figure.value);
}

function count(value: number): string {
  return formatNumber(value, 0);
}

/**
 * En un coup d'œil (EXT-102) : quatre tuiles, chacune présente seulement si le rôle a accès au
 * module. Chaque chiffre vient de l'API ; une tuile en panne le dit sans bloquer les autres.
 */
export function ProfileGlance() {
  const { portfolio, academy, gameRoom, badges } = useProfileGlance();
  if (portfolio === null && academy === null && gameRoom === null && badges === null) {
    return null;
  }
  const portfolioText =
    portfolio === null
      ? null
      : textOf(portfolio, ({ main }) => {
          if (main === null) {
            // Les portefeuilles d'exemple et de concours ne comptent pas ici : le dire, sans laisser croire
            // qu'il n'y en a aucun (critique de design du 14/11/2026)
            return { value: "—", detail: "Aucun portefeuille personnel" };
          }
          // Gain depuis le début en part du capital initial (docs/formules.md, F-TRD-02)
          const ratio = profitRatio(main);
          return {
            value: formatPercent(ratio, 2),
            detail: `« ${main.name} », depuis le début`,
            tone: ratio > 0 ? "gain" : ratio < 0 ? "loss" : "neutral",
            to: `/portfolios/${main.id}`,
          };
        });
  const academyText =
    academy === null
      ? null
      : textOf(academy, ({ read, total }) => ({
          value: `${count(read)} / ${count(total)}`,
          detail: "leçons lues",
        }));
  const gameRoomText =
    gameRoom === null
      ? null
      : textOf(gameRoom, ({ score, passed, total }) => ({
          value: `${count(score)} pts`,
          detail: `${count(passed)} ${passed > 1 ? "niveaux réussis" : "niveau réussi"} sur ${count(total)}`,
        }));
  const badgesText =
    badges === null
      ? null
      : textOf(badges, ({ won, total }) => ({
          value: count(won),
          detail: `${won > 1 ? "gagnés" : "gagné"} sur ${count(total)} défis`,
        }));

  return (
    <section aria-labelledby="profil-coup-d-oeil" className="flex flex-col gap-3">
      <h2 id="profil-coup-d-oeil" className="font-display text-lg">
        En un coup d'œil
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {portfolioText !== null && (
          <GlanceTile
            module="/portfolios"
            label="Portefeuille"
            {...portfolioText}
            to={portfolioText.to ?? "/portfolios"}
          />
        )}
        {academyText !== null && (
          <GlanceTile module="/academy" label="Académie" {...academyText} to="/academy/progress" />
        )}
        {gameRoomText !== null && (
          <GlanceTile
            module="/game-room"
            label="Salle des jeux"
            {...gameRoomText}
            to="/game-room"
          />
        )}
        {badgesText !== null && (
          <GlanceTile module="/arena" label="Badges" {...badgesText} to="/arena" />
        )}
      </div>
    </section>
  );
}
