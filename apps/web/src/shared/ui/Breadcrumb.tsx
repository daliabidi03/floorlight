import { ChevronRight } from "lucide-react";
import { Fragment } from "react";
import { Link } from "react-router";

/** Un pas du fil d'Ariane : un lien s'il mène à une page que le rôle peut ouvrir. */
export interface Crumb {
  label: string;
  to?: string;
}

/**
 * Le fil d'Ariane d'une page de l'application (EXT-212, EXT-226) : « Accueil », la rubrique de la
 * barre latérale, puis la page courante, marquée pour les lecteurs d'écran.
 */
export function Breadcrumb({ trail }: { trail: readonly Crumb[] }) {
  const last = trail.length - 1;
  return (
    <nav aria-label="Fil d'Ariane">
      <ol className="flex flex-wrap items-center gap-1.5 text-sm text-text-muted">
        <li>
          <Link to="/dashboard" className="hover:text-text hover:underline">
            Accueil
          </Link>
        </li>
        {trail.map((crumb, index) => (
          <Fragment key={crumb.label}>
            <li aria-hidden="true">
              <ChevronRight size={14} />
            </li>
            {index === last ? (
              <li aria-current="page" className="text-accent-text">
                {crumb.label}
              </li>
            ) : (
              <li>
                {crumb.to === undefined ? (
                  crumb.label
                ) : (
                  <Link to={crumb.to} className="hover:text-text hover:underline">
                    {crumb.label}
                  </Link>
                )}
              </li>
            )}
          </Fragment>
        ))}
      </ol>
    </nav>
  );
}
