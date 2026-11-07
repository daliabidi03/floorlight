import { useQueryClient } from "@tanstack/react-query";
import { Menu, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";

import { useSession } from "@/features/auth/hooks/useSession";
import { classNames } from "@/shared/lib/class-names";
import { useSessionStore } from "@/shared/lib/session-store";
import { useGlassGlow } from "@/shared/lib/useGlassGlow";
import { useLightRenderingMark } from "@/shared/lib/useLightRenderingMark";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { GlassSurface } from "@/shared/ui/GlassSurface";
import { ThemeToggle } from "@/shared/ui/ThemeToggle";
import { Tooltip } from "radix-ui";

import { BrandMark } from "./BrandMark";
import { DisclaimerBanner } from "./DisclaimerBanner";
import { Logotype } from "./Logotype";
import { PageTransition } from "./PageTransition";
import { NAV_LINK_CLASSES } from "./nav-link-classes";
import { type PublicNavItem, PublicNavLink } from "./PublicNavLink";
import { SiteFooter } from "./SiteFooter";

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
const WIDE_PAGES = ["/", "/discover"];
// Une description s'ouvre vite au survol : elle aide à choisir, elle ne doit pas se faire attendre
const DESCRIPTION_DELAY_MS = 300;

/** Le seul bouton coloré de l'en-tête : commencer, ou ouvrir le simulateur si une session existe. */
function AccountLinks() {
  const status = useSession();
  if (status === "authenticated") {
    return <ButtonLink to="/dashboard">Ouvrir le simulateur</ButtonLink>;
  }
  return (
    <>
      <NavLink to="/login" className={NAV_LINK_CLASSES}>
        Se connecter
      </NavLink>
      <ButtonLink to="/register">Commencer gratuitement</ButtonLink>
    </>
  );
}

/**
 * Cadre des pages publiques (refonte 2, ADR-029 D1) : en-tête avec le logo, la navigation d'un
 * visiteur (chaque lien décrit au survol et au focus), le thème, « Se connecter » et un seul bouton
 * coloré ; pied de page en colonnes.
 */
export function PublicLayout() {
  const acknowledgeSignOut = useSessionStore((state) => state.acknowledgeSignOut);
  const sessionStatus = useSessionStore((state) => state.status);
  const queryClient = useQueryClient();
  // Le menu d'un petit écran est ouvert sur une page : il se referme dès qu'on en change
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const menuId = useId();
  const location = useLocation();
  const isMenuOpen = menuOpenOn === location.pathname;
  useGlassGlow();
  useLightRenderingMark();
  // Une page publique est affichée : la déconnexion volontaire est terminée, et les données de
  // l'utilisateur sont oubliées (aucun écran protégé n'est plus affiché pour les relire). Revenir
  // ensuite sur un écran protégé renverra vers la connexion, comme pour toute session absente.
  useEffect(() => {
    if (sessionStatus === "signed-out" && acknowledgeSignOut()) {
      queryClient.clear();
    }
  }, [sessionStatus, acknowledgeSignOut, queryClient]);
  return (
    <div className="relative isolate flex min-h-screen flex-col bg-bg text-text">
      <div aria-hidden="true" className="light-room fixed -z-10" />
      <a
        href="#main-content"
        className="sr-only z-50 rounded-field bg-accent px-4 py-2 text-accent-contrast focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Aller au contenu
      </a>
      {/* Sur l'accueil, l'avertissement est dans le pied de page (NFR-10, ADR-033 D8) */}
      {location.pathname !== "/" && <DisclaimerBanner status={null} />}
      <header className="sticky top-0 z-30 border-b border-border bg-[color-mix(in_oklab,var(--bg)_88%,transparent)] backdrop-blur-md">
        <div
          className={classNames(
            "mx-auto flex min-h-16 items-center gap-3 px-4 py-2",
            // Ces pages sont plus larges que les autres : logo et titre partent du même bord
            WIDE_PAGES.includes(location.pathname) ? "max-w-[1500px] md:px-8" : "max-w-6xl md:px-6",
          )}
        >
          <Link to="/" className="mr-2 flex shrink-0 items-center gap-2.5">
            <BrandMark size={30} />
            <Logotype height={21} />
          </Link>
          <Tooltip.Provider delayDuration={DESCRIPTION_DELAY_MS}>
            <nav
              aria-label="Navigation du site"
              className="ml-auto hidden items-center gap-1 lg:flex"
            >
              {MENU.map((item) => (
                <PublicNavLink key={item.to} item={item} />
              ))}
            </nav>
          </Tooltip.Provider>
          <div className="ml-auto flex items-center gap-1 lg:ml-0">
            <div className="hidden items-center gap-1 sm:flex">
              <AccountLinks />
            </div>
            <ThemeToggle />
            <button
              type="button"
              aria-expanded={isMenuOpen}
              aria-controls={menuId}
              onClick={() => {
                setMenuOpenOn(isMenuOpen ? null : location.pathname);
              }}
              className="inline-flex size-10 items-center justify-center rounded-field text-text hover:bg-surface-2 lg:hidden"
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
          className="border-t border-border px-4 py-3 lg:hidden"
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
          <div className="mt-3 flex items-center gap-2 sm:hidden">
            <AccountLinks />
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
