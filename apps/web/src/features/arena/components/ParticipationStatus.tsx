import { ArrowLeftRight } from "lucide-react";
import { Link } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { ButtonLink } from "@/shared/ui/ButtonLink";

import { useCompetitions } from "../hooks/useCompetitions";
import { competitionPath, primaryActionOf } from "../utils/competition-text";

/** Un titre de concours entre guillemets, sans retour à la ligne après « ni avant ». */
function quoted(title: string): string {
  return `«\u00a0${title}\u00a0»`;
}

/**
 * Mon statut de participation (EXT-239 § 6.1, zone 1) : à quels concours en cours ou à venir je
 * suis inscrit, avec le lien vers mon classement, et ceux qui acceptent encore mon inscription.
 * Inscrit à un concours en cours, le seul bouton plein de la page est ici : trader dans ce
 * concours (dans le premier écran à toutes les largeurs). Lu sur la liste des concours, la même
 * lecture que celle de l'onglet (aucune requête de plus).
 */
export function ParticipationStatus() {
  const { hasPermission } = useCurrentUser();
  const { competitions } = useCompetitions();
  // Lu avec la liste de l'onglet, qui a son squelette ; le formateur a déjà son avis
  if (competitions === null || !hasPermission("order:place")) {
    return null;
  }
  const entered = competitions.filter(
    (competition) => competition.myEntry !== null && competition.status !== "FINISHED",
  );
  const open = competitions.filter(
    (competition) => competition.myEntry === null && competition.isOpenForEntries,
  );
  const primary = primaryActionOf(competitions, true);
  const trading =
    primary?.kind === "TRADE"
      ? (competitions.find((competition) => competition.id === primary.competitionId) ?? null)
      : null;
  return (
    <section
      aria-label="Ma participation"
      // Sous 1 024 px, l'action principale passe sous le texte, sur toute la largeur : à côté, son
      // libellé passait à la ligne et son icône flottait loin du texte (EXT-241, partie D)
      className="flex flex-col gap-3 rounded-card border border-border bg-surface-1 px-4 py-3 text-sm lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="flex flex-col gap-1">
        {entered.length === 0 ? (
          <p className="text-text">Aucune inscription en cours ou à venir.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {entered.map((competition) => (
              <li key={competition.id} className="flex flex-wrap items-baseline gap-x-3">
                <span className="text-text">Inscrit à {quoted(competition.title)}</span>
                <Link
                  to={competitionPath(competition.id)}
                  className="text-accent-text underline underline-offset-4"
                >
                  Mon classement <span className="sr-only">: {competition.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {open[0] === undefined ? (
          <p className="text-text-muted">
            Aucun autre concours n'accepte d'inscription pour l'instant.
          </p>
        ) : (
          // Le premier concours ouvert : sa carte, dans la liste, porte le bouton d'inscription
          <p className="text-text-muted">
            {String(open.length)} {open.length > 1 ? "concours acceptent" : "concours accepte"}{" "}
            encore votre inscription :{" "}
            <a
              href={`#concours-${open[0].id}`}
              className="text-accent-text underline underline-offset-4"
            >
              s'inscrire à {quoted(open[0].title)}
            </a>
            {open.length > 1 ? ", …" : "."}
          </p>
        )}
      </div>
      {trading?.myEntry !== null && trading?.myEntry !== undefined && (
        <ButtonLink
          to={`/trade?portfolioId=${trading.myEntry.portfolioId}`}
          // Sur un téléphone, le libellé seul, centré : il tient sur deux lignes sans icône isolée
          icon={
            <ArrowLeftRight size={18} aria-hidden="true" className="hidden shrink-0 sm:block" />
          }
          className="w-full lg:w-auto lg:shrink-0"
        >
          Trader dans {quoted(trading.title)}
        </ButtonLink>
      )}
    </section>
  );
}
