import { Menu, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";

import { useSession } from "@/features/auth/hooks/useSession";
import { InstrumentSearch } from "@/features/markets/components/InstrumentSearch";
import { classNames } from "@/shared/lib/class-names";
import { useSessionStore } from "@/shared/lib/session-store";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { ThemeToggle } from "@/shared/ui/ThemeToggle";

import { BrandMark } from "./BrandMark";
import { DisclaimerBanner } from "./DisclaimerBanner";
import { PageTransition } from "./PageTransition";
import { SiteFooter } from "./SiteFooter";

const MENU = [
  { to: "/markets", label: "Marchés" },
  { to: "/strategies", label: "Stratégies" },
  { to: "/discover", label: "Découvrir" },
  { to: "/about", label: "À propos" },
];

const LINK_CLASSES = "inline-flex min-h-10 items-center rounded-field px-3 text-sm";

function menuLinkClasses({ isActive }: { isActive: boolean }) {
  return classNames(LINK_CLASSES, isActive ? "text-text" : "text-text-muted hover:text-text");
}

/** Le seul bouton coloré de l'en-tête : commencer, ou ouvrir le simulateur si une session existe. */
function AccountLinks() {
  const status = useSession();
  if (status === "authenticated") {
    return <ButtonLink to="/dashboard">Ouvrir le simulateur</ButtonLink>;
  }
  return (
    <>
      <NavLink to="/login" className={menuLinkClasses}>
        Se connecter
      </NavLink>
      <ButtonLink to="/register">Commencer</ButtonLink>
    </>
  );
}

/**
 * Cadre des pages publiques (refonte 2) : en-tête avec le logo, la recherche Ctrl+K, le menu, le
 * thème et un seul bouton coloré ; pied de page riche en colonnes, avec les sources citées.
 */
export function PublicLayout() {
  const acknowledgeSignOut = useSessionStore((state) => state.acknowledgeSignOut);
  // Le menu d'un petit écran est ouvert sur une page : il se referme dès qu'on en change
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const menuId = useId();
  const location = useLocation();
  const isMenuOpen = menuOpenOn === location.pathname;
  // Une page publique est affichée : la déconnexion volontaire est terminée. Revenir ensuite sur
  // un écran protégé renverra vers la connexion, comme pour toute session absente.
  useEffect(() => {
    acknowledgeSignOut();
  }, [acknowledgeSignOut]);
  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-field bg-accent px-4 py-2 text-accent-contrast focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Aller au contenu
      </a>
      <DisclaimerBanner status={null} />
      <header className="sticky top-0 z-30 border-b border-border bg-[color-mix(in_oklab,var(--bg)_88%,transparent)] backdrop-blur-md">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center gap-3 px-4 py-2 md:px-6">
          <Link
            to="/"
            className="mr-2 flex shrink-0 items-center gap-3 font-display text-lg font-semibold"
          >
            <BrandMark />
            Floorlight
          </Link>
          <InstrumentSearch />
          <nav
            aria-label="Navigation du site"
            className="ml-auto hidden items-center gap-1 lg:flex"
          >
            {MENU.map(({ to, label }) => (
              <NavLink key={to} to={to} className={menuLinkClasses}>
                {label}
              </NavLink>
            ))}
          </nav>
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
          <ul className="flex flex-col gap-1">
            {MENU.map(({ to, label }) => (
              <li key={to}>
                <NavLink to={to} className={menuLinkClasses}>
                  {label}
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
        <PageTransition>
          <Outlet />
        </PageTransition>
      </main>
      <SiteFooter />
    </div>
  );
}
