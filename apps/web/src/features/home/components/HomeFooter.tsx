import { ExternalLink } from "lucide-react";
import { Link } from "react-router";

import { DISCLAIMER_TAIL } from "@/app/layout/disclaimer";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useChapterVisibility } from "../hooks/useChapterVisibility";
import { useOfficialSources } from "../hooks/useOfficialSources";

const LINKS = [
  { to: "/register", label: "S'inscrire" },
  { to: "/login", label: "Se connecter" },
  { to: "/about", label: "À propos" },
  { to: "/design", label: "Design system" },
];

/**
 * Pied de la page d'accueil (ADR-015 D6) : les institutions publiques dont Floorlight cite les
 * données, lues dans l'API ; l'avertissement de toujours (NFR-10) ; les liens utiles.
 */
export function HomeFooter() {
  const { ref, isNear } = useChapterVisibility();
  const { sources, isLoading, hasError } = useOfficialSources(isNear);
  return (
    <section
      ref={ref}
      aria-labelledby="sources-title"
      className="border-t border-border bg-surface-1 py-16"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 md:px-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <h2 id="sources-title" className="text-xl">
            Sources officielles
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Les institutions publiques dont Floorlight cite les données, chacune avec sa licence sur
            les écrans qui l'utilisent.
          </p>
          {isLoading && <Skeleton className="mt-4 h-40 w-full" />}
          {hasError && (
            <p className="mt-4 text-sm text-text-muted">
              La liste des sources n'a pas pu être lue ; chaque écran cite toujours les siennes.
            </p>
          )}
          {sources.length > 0 && (
            <ul className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {sources.map((source) => (
                <li key={source.code}>
                  {source.url === null ? (
                    source.name
                  ) : (
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-start gap-1 text-text underline-offset-2 hover:underline"
                    >
                      {source.name}
                      <ExternalLink size={12} aria-hidden="true" className="mt-1 shrink-0" />
                      <span className="sr-only"> (nouvel onglet)</span>
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex flex-col gap-6 lg:col-span-4">
          <div>
            <h2 className="text-xl">Avertissement</h2>
            <p className="mt-1 text-sm text-text-muted">
              Simulation éducative : {DISCLAIMER_TAIL}. Les prix sont réels quand une source
              publique les donne, simulés sinon, et toujours signalés.
            </p>
          </div>
          <nav aria-label="Liens de la page d'accueil">
            <ul className="flex flex-col gap-1 text-sm">
              {LINKS.map(({ to, label }) => (
                <li key={to}>
                  <Link to={to} className="inline-flex min-h-10 items-center text-text underline">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </section>
  );
}
