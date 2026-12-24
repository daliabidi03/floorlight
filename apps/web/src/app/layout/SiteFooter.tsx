import { ArrowUpRight, Languages } from "lucide-react";
import { useRef } from "react";
import { Link, useLocation } from "react-router";

import { useSession } from "@/features/auth/hooks/useSession";
import { useOfficialSources } from "@/features/home/hooks/useOfficialSources";
import { revealProps } from "@/features/home/utils/reveal";
import { useIsNearViewport } from "@/shared/lib/useIsNearViewport";

import { BrandMark } from "./BrandMark";
import { DISCLAIMER_TAIL } from "./disclaimer";
import { FooterClosing } from "./FooterClosing";
import { Logotype } from "./Logotype";

interface FooterColumn {
  title: string;
  links: { to: string; label: string }[];
  /** Les écrans du simulateur : un visiteur passe d'abord par la connexion (EXT-98). */
  isForSignedIn?: boolean;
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
    isForSignedIn: true,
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
    // Le design system sert aux curieux de l'interface, pas au visiteur : il est lié depuis
    // « Les technologies » d'À propos (EXT-97)
    links: [{ to: "/about", label: "À propos" }],
  },
];
/** Titres de colonne en petites capitales grises : ils rangent, les liens se lisent. */
const COLUMN_HEADING = "text-xs font-semibold tracking-[0.12em] text-text-muted uppercase";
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
/** Pour un visiteur, la connexion qui ramène ensuite à l'écran demandé (EXT-98). */
function signInFirst(to: string): string {
  return `/login?redirection=${encodeURIComponent(to)}`;
}

export function SiteFooter() {
  const isSignedIn = useSession() === "authenticated";
  // La grande image de clôture : une fois, sur l'accueil
  const { pathname } = useLocation();
  return (
    <footer className="site-footer border-t border-[var(--hairline)] bg-surface-1">
      <div className="public-frame pt-14 pb-8">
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
              <h2 className={COLUMN_HEADING}>{column.title}</h2>
              {column.isForSignedIn === true && !isSignedIn && (
                <p className="mt-1 text-xs text-text-muted">Après connexion</p>
              )}
              <ul className="mt-3 flex flex-col gap-1 text-sm">
                {column.links.map((link, linkIndex) => (
                  <li key={link.to} {...revealProps(linkIndex)}>
                    <Link
                      to={
                        column.isForSignedIn === true && !isSignedIn
                          ? signInFirst(link.to)
                          : link.to
                      }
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
      </div>
      {pathname === "/" && <FooterClosing />}
    </footer>
  );
}
