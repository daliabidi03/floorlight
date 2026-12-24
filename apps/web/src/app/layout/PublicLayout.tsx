import { Menu, X } from "lucide-react";
import { useId, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";

import { useSession } from "@/features/auth/hooks/useSession";
import { classNames } from "@/shared/lib/class-names";
import { useLightRenderingMark } from "@/shared/lib/useLightRenderingMark";
import { useSpace } from "@/shared/lib/space";
import { GlassSurface } from "@/shared/ui/GlassSurface";
import { Tooltip } from "radix-ui";

import { BrandMark } from "./BrandMark";
import { DisclaimerBanner } from "./DisclaimerBanner";
import { Logotype } from "./Logotype";
import { PageTransition } from "./PageTransition";
import { NAV_LINK_CLASSES } from "./nav-link-classes";
import { type PublicNavItem, PublicNavLink } from "./PublicNavLink";
import { PublicHeaderActions } from "./PublicHeaderActions";
import { SiteFooter } from "./SiteFooter";
import { useAcknowledgeSignOut } from "./useAcknowledgeSignOut";

/** La navigation d'un visiteur (ADR-029 D1) : tout se découvre sans compte. */
const MENU: PublicNavItem[] = [
  {
    to: "/markets",
    label: "Marchés",
    description: "Les instruments en direct et leurs fiches, sans compte.",
  },
  {
    to: "/discover",
    label: "Découvrir",
    description: "Ce qu'est Floorlight, pour qui, et comment commencer.",
  },
  {
    to: "/learn",
    label: "Apprendre",
    description: "Les parcours de l'Académie et le glossaire des termes financiers.",
  },
  {
    to: "/sources",
    label: "Sources",
    description: "D'où vient chaque donnée, et ce qui est calculé ou simulé.",
  },
  {
    to: "/about",
    label: "À propos",
    description: "Le projet, pour qui il est fait et qui l'a construit.",
  },
];
// Une description s'ouvre vite au survol : elle aide à choisir, elle ne doit pas se faire attendre
const DESCRIPTION_DELAY_MS = 300;

/** Dans le menu d'un petit écran, un visiteur trouve aussi « Se connecter » (EXT-98). */
function MenuVisitorLink() {
  const status = useSession();
  if (status !== "anonymous" && status !== "signed-out") {
    return null;
  }
  return (
    <NavLink to="/login" className={NAV_LINK_CLASSES}>
      Se connecter
    </NavLink>
  );
}

/**
 * Cadre des pages publiques (refonte 2, ADR-029 D1) : en-tête avec le logo, la navigation (chaque
 * lien décrit au survol et au focus), puis les boutons de l'état de connexion (EXT-98) ;
 * pied de page en colonnes. Ni Dali ni la cloche : ils n'existent que dans l'application (EXT-88).
 */
export function PublicLayout() {
  // Le menu d'un petit écran est ouvert sur une page : il se referme dès qu'on en change
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const menuId = useId();
  const location = useLocation();
  const isMenuOpen = menuOpenOn === location.pathname;
  // La partie publique, toujours en clair, dans le registre de l'accueil (EXT-88)
  useSpace("public");
  useLightRenderingMark();
  useAcknowledgeSignOut();
  return (
    <div className="relative isolate flex min-h-screen flex-col bg-bg text-text">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-field bg-accent px-4 py-2 text-accent-contrast focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Aller au contenu
      </a>
      {/* Sur l'accueil, l'avertissement est dans le pied de page (NFR-10, ADR-033 D8) */}
      {location.pathname !== "/" && <DisclaimerBanner status={null} />}
      <header className="site-header sticky top-0 z-30 border-b border-border">
        {/* Un seul bord pour toute la partie publique : logo, titres et pied de page s'alignent */}
        <div className="public-frame flex min-h-16 items-center gap-3 py-2">
          <Link to="/" className="mr-2 flex shrink-0 items-center gap-2.5">
            <BrandMark size={30} />
            {/* Sous 400 px, la marque seule : le bouton et le menu tiennent sur la ligne (EXT-92) */}
            <span className="max-[399px]:hidden">
              <Logotype height={21} />
            </span>
            <span className="sr-only min-[400px]:hidden">Floorlight</span>
          </Link>
          <Tooltip.Provider delayDuration={DESCRIPTION_DELAY_MS}>
            <nav
              aria-label="Navigation du site"
              className="ml-auto hidden items-center gap-1 xl:flex"
            >
              {/* À propos reste dans le menu d'un petit écran et le pied de page (audit de design) */}
              {MENU.filter((item) => item.to !== "/about").map((item, index) => (
                <PublicNavLink key={item.to} item={item} index={index} />
              ))}
            </nav>
          </Tooltip.Provider>
          <div className="ml-auto flex items-center gap-1 xl:ml-0">
            <PublicHeaderActions />
            <button
              type="button"
              aria-expanded={isMenuOpen}
              aria-controls={menuId}
              onClick={() => {
                setMenuOpenOn(isMenuOpen ? null : location.pathname);
              }}
              className="inline-flex size-10 items-center justify-center rounded-field text-text hover:bg-surface-2 xl:hidden"
            >
              {isMenuOpen ? (
                <X aria-hidden="true" className="size-5" />
              ) : (
                <Menu aria-hidden="true" className="size-5" />
              )}
              <span className="sr-only">Menu</span>
            </button>
          </div>
        </div>
        <nav
          id={menuId}
          aria-label="Navigation du site (petit écran)"
          hidden={!isMenuOpen}
          className="border-t border-border px-4 py-3 xl:hidden"
        >
          {/* Sur un écran tactile, pas de survol : la description s'écrit sous le libellé */}
          <ul className="flex flex-col gap-1">
            {MENU.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  className={({ isActive }) =>
                    classNames(
                      "flex min-h-11 flex-col justify-center rounded-field px-3 py-1.5",
                      isActive ? "bg-surface-2" : "hover:bg-surface-2",
                    )
                  }
                >
                  <span className="text-sm text-text">{item.label}</span>
                  <span className="text-xs text-text-muted">{item.description}</span>
                </NavLink>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <MenuVisitorLink />
          </div>
        </nav>
      </header>
      <main id="main-content" tabIndex={-1} className="relative isolate flex-1 outline-none">
        <div
          aria-hidden="true"
          className="terminal-grid pointer-events-none absolute inset-x-0 top-0 -z-10 h-96"
        />
        <GlassSurface>
          <PageTransition>
            <Outlet />
          </PageTransition>
        </GlassSurface>
      </main>
      <SiteFooter />
    </div>
  );
}
