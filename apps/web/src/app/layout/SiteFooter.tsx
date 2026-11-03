import { Link } from "react-router";

import { BrandMark } from "./BrandMark";
import { DISCLAIMER_TAIL } from "./disclaimer";

interface FooterColumn {
  title: string;
  /** Ce que la colonne a en commun, quand ce n'est pas évident (compte nécessaire). */
  note?: string;
  links: { to: string; label: string }[];
}

const COLUMNS: FooterColumn[] = [
  {
    title: "Marchés",
    links: [
      { to: "/markets", label: "Tous les marchés" },
      { to: "/markets?classe=EQUITY", label: "Actions" },
      { to: "/markets?classe=FOREX", label: "Devises" },
      { to: "/markets?classe=COMMODITY", label: "Matières premières" },
      { to: "/markets?classe=BOND", label: "Obligations" },
      { to: "/markets?classe=INDEX", label: "Indices" },
      { to: "/markets?place=BVMT", label: "Bourse de Tunis" },
    ],
  },
  {
    title: "Comprendre",
    links: [
      { to: "/discover", label: "Comment fonctionne une salle de marché" },
      { to: "/learn", label: "Apprendre" },
      { to: "/sources", label: "Sources et méthodologie" },
    ],
  },
  {
    title: "Simulateur",
    note: "compte gratuit",
    links: [
      { to: "/dashboard", label: "Tableau de bord" },
      { to: "/trade", label: "Trader" },
      { to: "/portfolios", label: "Portefeuilles" },
      { to: "/strategies", label: "Stratégies" },
      { to: "/my-analyses", label: "Mes analyses" },
    ],
  },
  {
    title: "Floorlight",
    links: [
      { to: "/about", label: "À propos" },
      { to: "/design", label: "Design system" },
    ],
  },
];

/**
 * Pied de page des pages publiques (ADR-029) : les marchés, comprendre (dont « Sources et
 * méthodologie », qui cite chaque source), le simulateur, le projet ; puis l'avertissement de
 * toujours (NFR-10).
 */
export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface-1">
      {/* Tablette : le projet sur toute la largeur, puis les quatre colonnes de liens */}
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-8 gap-y-10 px-4 py-14 md:grid-cols-4 md:px-6 lg:grid-cols-5">
        <div className="col-span-2 flex flex-col gap-3 md:col-span-4 lg:col-span-1">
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
            {/* La note tient sur la ligne du titre : les premiers liens des colonnes restent alignés */}
            <h2 className="text-sm font-semibold text-text">
              {column.title}
              {column.note !== undefined && (
                <span className="ml-2 text-xs font-normal text-text-muted">{column.note}</span>
              )}
            </h2>
            <ul className="mt-3 flex flex-col gap-1.5 text-sm">
              {column.links.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="inline-flex min-h-8 items-center text-text-muted hover:text-text"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <p className="col-span-2 border-t border-border pt-6 text-xs text-text-muted md:col-span-4 lg:col-span-5">
          Simulation éducative : {DISCLAIMER_TAIL}. Les prix sont réels quand une source publique
          les donne, calculés ou simulés sinon, et toujours signalés.{" "}
          <Link to="/sources" className="underline underline-offset-4 hover:text-text">
            D'où viennent les données
          </Link>
        </p>
      </div>
    </footer>
  );
}
