import { ArrowUpRight, Languages } from "lucide-react";
import { useRef } from "react";
import { Link } from "react-router";

import { useOfficialSources } from "@/features/home/hooks/useOfficialSources";
import { revealProps } from "@/features/home/utils/reveal";
import { useIsNearViewport } from "@/shared/lib/useIsNearViewport";

import { BrandMark } from "./BrandMark";
import { DISCLAIMER_TAIL } from "./disclaimer";
import { Logotype } from "./Logotype";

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
      { to: "/discover", label: "Découvrir Floorlight" },
      { to: "/discover/trading-floor", label: "Comment fonctionne une salle de marché" },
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
/** Titres de colonne en petites capitales grises : ils rangent, les liens se lisent. */
const COLUMN_HEADING = "text-xs font-semibold tracking-[0.12em] text-text-muted uppercase";
/** La phrase de la bannière finale : le nom du projet dit en français (« floor light »). */
const CLOSING_PHRASE = "En pleine lumière";
/** Assez pour montrer d'où viennent les données ; la liste complète est sur « Sources ». */
const SOURCES_SHOWN = 8;
/** La liste n'est demandée qu'à l'approche du pied de page. */
const FOOTER_APPROACH_PX = 400;

/** Les institutions publiques citées par le site, lues dans l'API, chacune vers son site. */
function OfficialSources() {
  const frame = useRef<HTMLElement>(null);
  const isNear = useIsNearViewport(frame, FOOTER_APPROACH_PX);
  const { sources } = useOfficialSources(isNear);
  return (
    <section
      ref={frame}
      aria-labelledby="footer-sources"
      className="min-h-32 border-t border-[var(--hairline)] py-8"
    >
      <h2 id="footer-sources" className={COLUMN_HEADING}>
        Sources officielles
      </h2>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-text-muted">
        {sources.slice(0, SOURCES_SHOWN).map((source) => (
          <li key={source.code}>
            {source.url === null ? (
              source.name
            ) : (
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-8 items-center gap-1 hover:text-text"
              >
                {source.name}
                <ArrowUpRight aria-hidden="true" className="size-3" />
                <span className="sr-only"> (nouvel onglet)</span>
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Pied de page des pages publiques (ADR-033 D7) : le logo et sa promesse, la navigation, les sources
 * officielles, puis le projet, l'avertissement et les crédits des médias, discrets mais toujours là
 * (NFR-10).
 */
export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--hairline)] bg-surface-1">
      <div className="mx-auto max-w-[1500px] px-4 pt-14 pb-8 md:px-8">
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 md:grid-cols-4 lg:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))]">
          {/* Sur l'accueil, chaque ligne apparaît à son tour (ADR-063 D2) ; ailleurs, l'attribut est inerte */}
          <div
            className="col-span-2 flex flex-col gap-4 md:col-span-4 lg:col-span-1"
            {...revealProps(0)}
          >
            <Link to="/" className="inline-flex w-fit items-center gap-3">
              <BrandMark size={38} />
              <Logotype height={24} />
            </Link>
            <p className="max-w-xs text-sm text-text-muted">
              La lumière sur la salle de marché : apprendre à lire les marchés, sans risquer un
              centime.
            </p>
            <p className="inline-flex items-center gap-2 text-sm text-text-muted">
              <Languages aria-hidden="true" className="size-4" />
              Français · formats fr-FR
            </p>
          </div>
          {COLUMNS.map((column, columnIndex) => (
            <nav key={column.title} aria-label={column.title} {...revealProps(columnIndex + 1)}>
              {/* La note tient sur la ligne du titre : les premiers liens des colonnes restent alignés */}
              <h2 className={COLUMN_HEADING}>
                {column.title}
                {column.note !== undefined && (
                  <span className="ml-2 font-normal tracking-normal whitespace-nowrap normal-case">
                    {column.note}
                  </span>
                )}
              </h2>
              <ul className="mt-3 flex flex-col gap-1 text-sm">
                {column.links.map((link, linkIndex) => (
                  <li key={link.to} {...revealProps(linkIndex)}>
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
        </div>
        <div className="mt-10">
          <OfficialSources />
        </div>
        <div className="flex flex-col gap-2 border-t border-[var(--hairline)] pt-6 text-xs text-text-muted">
          <p {...revealProps(0)}>
            Simulation éducative : {DISCLAIMER_TAIL}. Les prix sont réels quand une source publique
            les donne, calculés ou simulés sinon, et toujours signalés.
          </p>
          <p {...revealProps(1)}>
            Projet Intégré ESPRIT, option Fintech, 2026-2027.{" "}
            <Link
              to="/sources#credits"
              className="underline decoration-dotted underline-offset-4 hover:text-text"
            >
              Crédits
            </Link>
          </p>
        </div>
        {/* Bannière finale : une phrase en grandes capitales espacées, sur une ligne, justifiée sur toute
            la largeur (taille liée à la largeur de l'écran, plafonnée à celle du pied de page) */}
        <p
          lang="fr"
          {...revealProps(2)}
          className="mt-12 font-display text-[clamp(1.25rem,6vw,5.75rem)] leading-none font-light tracking-[0.16em] whitespace-nowrap text-text-muted uppercase [text-align-last:justify] text-justify"
        >
          {CLOSING_PHRASE}
        </p>
      </div>
    </footer>
  );
}
