import { ExternalLink } from "lucide-react";
import { Link } from "react-router";

import { useChapterVisibility } from "@/features/home/hooks/useChapterVisibility";
import { useOfficialSources } from "@/features/home/hooks/useOfficialSources";
import { Skeleton } from "@/shared/ui/Skeleton";

import { BrandMark } from "./BrandMark";
import { DISCLAIMER_TAIL } from "./disclaimer";

const COLUMNS: { title: string; links: { to: string; label: string }[] }[] = [
  {
    title: "Produit",
    links: [
      { to: "/dashboard", label: "Tableau de bord" },
      { to: "/trade", label: "Trader" },
      { to: "/portfolios", label: "Portefeuilles" },
      { to: "/strategies", label: "Stratégies" },
      { to: "/my-analyses", label: "Mes analyses" },
    ],
  },
  {
    title: "Marchés",
    links: [
      { to: "/markets?classe=EQUITY", label: "Actions" },
      { to: "/markets?classe=FOREX", label: "Devises" },
      { to: "/markets?classe=COMMODITY", label: "Matières premières" },
      { to: "/markets?classe=BOND", label: "Obligations" },
      { to: "/markets?classe=INDEX", label: "Indices" },
      { to: "/markets?place=BVMT", label: "Bourse de Tunis" },
    ],
  },
  {
    title: "Apprendre",
    links: [
      { to: "/discover", label: "Comment fonctionne une salle de marché" },
      { to: "/academy", label: "Académie" },
      { to: "/about", label: "À propos" },
      { to: "/design", label: "Design system" },
    ],
  },
];

/**
 * Pied de page des pages publiques (refonte 2) : le produit, les marchés, apprendre, puis les
 * institutions publiques dont Floorlight cite les données (lues dans l'API, ADR-015 D6), et
 * l'avertissement de toujours (NFR-10).
 */
export function SiteFooter() {
  const { ref, isNear } = useChapterVisibility();
  const { sources, isLoading, hasError } = useOfficialSources(isNear);
  return (
    <footer ref={ref} className="border-t border-border bg-surface-1">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-8 gap-y-10 px-4 py-14 md:grid-cols-4 md:px-6">
        <div className="col-span-2 flex flex-col gap-3 md:col-span-1">
          <Link
            to="/"
            className="inline-flex items-center gap-2 font-display text-lg font-semibold"
          >
            <BrandMark />
            Floorlight
          </Link>
          <p className="text-sm text-text-muted">
            Simulateur pédagogique de salle de marché. Projet Intégré ESPRIT, option Fintech,
            2026-2027.
          </p>
        </div>
        {COLUMNS.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="font-numeric text-xs font-normal tracking-widest text-text-muted uppercase">
              {column.title}
            </h2>
            <ul className="mt-3 flex flex-col gap-1.5 text-sm">
              {column.links.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="inline-flex min-h-8 items-center text-text hover:text-accent-text"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <section aria-labelledby="footer-sources" className="col-span-2 md:col-span-4">
          <h2
            id="footer-sources"
            className="font-numeric text-xs font-normal tracking-widest text-text-muted uppercase"
          >
            Sources officielles citées
          </h2>
          {isLoading && <Skeleton className="mt-3 h-24 w-full" />}
          {hasError && (
            <p className="mt-3 text-sm text-text-muted">
              La liste des sources n'a pas pu être lue ; chaque écran cite toujours les siennes.
            </p>
          )}
          {sources.length > 0 && (
            <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {sources.map((source) => (
                <li key={source.code}>
                  {source.url === null ? (
                    <span className="text-text-muted">{source.name}</span>
                  ) : (
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-start gap-1 text-text-muted hover:text-text"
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
        </section>
        <p className="col-span-2 border-t border-border pt-6 text-xs text-text-muted md:col-span-4">
          Simulation éducative : {DISCLAIMER_TAIL}. Les prix sont réels quand une source publique
          les donne, simulés sinon, et toujours signalés.
        </p>
      </div>
    </footer>
  );
}
