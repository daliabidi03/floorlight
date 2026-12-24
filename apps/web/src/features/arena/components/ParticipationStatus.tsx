import { Link } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";

import { useCompetitions } from "../hooks/useCompetitions";
import { competitionPath } from "../utils/competition-text";

/** Un titre de concours entre guillemets, sans retour à la ligne après « ni avant ». */
function quoted(title: string): string {
  return `«\u00a0${title}\u00a0»`;
}

/**
 * Mon statut de participation (EXT-239 § 6.1, zone 1) : à quels concours en cours ou à venir je
 * suis inscrit, avec le lien vers mon classement, et ceux qui acceptent encore mon inscription.
 * Le concours en cours est en tête de page (MyStandingBand). Lu sur la liste des concours, la même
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
  // Mon concours en cours est déjà en tête de page, avec son bouton : ici, le reste seulement
  const running = entered.filter((competition) => competition.status === "RUNNING");
  const upcoming = entered.filter((competition) => competition.status !== "RUNNING");
  if (running.length > 0 && upcoming.length === 0 && open.length === 0) {
    return null;
  }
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
            {upcoming.map((competition) => (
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
        {open[0] !== undefined && (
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
    </section>
  );
}
