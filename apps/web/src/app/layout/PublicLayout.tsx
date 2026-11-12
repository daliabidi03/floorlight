import { Menu, X } from "lucide-react";
import { useId, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";

import { useSession } from "@/features/auth/hooks/useSession";
import { DaliButton } from "@/features/dali/components/DaliButton";
import { revealProps } from "@/features/home/utils/reveal";
import { NotificationBell } from "@/features/notifications/components/NotificationBell";
import { classNames } from "@/shared/lib/class-names";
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
const WIDE_PAGES = ["/", "/discover"];
// Une description s'ouvre vite au survol : elle aide à choisir, elle ne doit pas se faire attendre
const DESCRIPTION_DELAY_MS = 300;

/** Rang d'apparition des liens de compte sur l'accueil, après ceux du menu (ADR-063 D2). */
const ACCOUNT_LINKS_RANK = 6;

/** Le seul bouton coloré de l'en-tête : commencer, ou ouvrir le simulateur si une session existe. */
function AccountLinks() {
  const status = useSession();
  if (status === "authenticated") {
    return (
      <span className="inline-flex" {...revealProps(ACCOUNT_LINKS_RANK)}>
        <ButtonLink to="/dashboard">Ouvrir le simulateur</ButtonLink>
      </span>
    );
  }
  return (
    <>
      <NavLink to="/login" className={NAV_LINK_CLASSES} {...revealProps(ACCOUNT_LINKS_RANK)}>
        Se connecter
      </NavLink>
      <span className="inline-flex" {...revealProps(ACCOUNT_LINKS_RANK + 1)}>
        <ButtonLink to="/register">Commencer gratuitement</ButtonLink>
      </span>
    </>
  );
}

/** Dali et la cloche, pour une session ouverte : les mêmes que dans l'application (EXT-84). */
function SessionTools() {
  const status = useSession();
  if (status !== "authenticated") {
    return null;
  }
  return (
    <>
      <DaliButton />
      <NotificationBell />
    </>
  );
}

/**
 * Cadre des pages publiques (refonte 2, ADR-029 D1) : en-tête avec le logo, la navigation d'un
 * visiteur (chaque lien décrit au survol et au focus), le thème, « Se connecter » et un seul bouton
 * coloré ; pied de page en colonnes.
 */
export function PublicLayout() {
  // Le menu d'un petit écran est ouvert sur une page : il se referme dès qu'on en change
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const menuId = useId();
  const location = useLocation();
  const isMenuOpen = menuOpenOn === location.pathname;
  useGlassGlow();
  useLightRenderingMark();
  useAcknowledgeSignOut();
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
              {MENU.map((item, index) => (
                <PublicNavLink key={item.to} item={item} index={index} />
              ))}
            </nav>
          </Tooltip.Provider>
          <div className="ml-auto flex items-center gap-1 lg:ml-0">
            <div className="hidden items-center gap-1 sm:flex">
              <AccountLinks />
            </div>
            <SessionTools />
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
