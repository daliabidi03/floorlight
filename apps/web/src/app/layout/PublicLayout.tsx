import { useEffect } from "react";
import { Link, NavLink, Outlet } from "react-router";

import { useSession } from "@/features/auth/hooks/useSession";

import { classNames } from "@/shared/lib/class-names";
import { useSessionStore } from "@/shared/lib/session-store";
import { ThemeToggle } from "@/shared/ui/ThemeToggle";

import { BrandMark } from "./BrandMark";
import { DisclaimerBanner } from "./DisclaimerBanner";
import { PageTransition } from "./PageTransition";

const PUBLIC_LINKS = [
  { to: "/design", label: "Design system" },
  { to: "/about", label: "À propos" },
];

const LINK_CLASSES = "inline-flex min-h-10 items-center rounded-field px-3 text-sm";

/** Liens du compte : se connecter ou s'inscrire, ou ouvrir le simulateur si une session existe. */
function AccountLinks() {
  const status = useSession();
  if (status === "authenticated") {
    return (
      <Link to="/dashboard" className={classNames(LINK_CLASSES, "text-text hover:underline")}>
        Ouvrir le simulateur
      </Link>
    );
  }
  return (
    <>
      <NavLink
        to="/login"
        className={({ isActive }) =>
          classNames(LINK_CLASSES, isActive ? "text-text" : "text-text-muted hover:text-text")
        }
      >
        Se connecter
      </NavLink>
      <Link to="/register" className={classNames(LINK_CLASSES, "bg-accent text-accent-contrast")}>
        Créer un compte
      </Link>
    </>
  );
}

/** Cadre des pages publiques : accueil, design system, à propos, connexion. */
export function PublicLayout() {
  const acknowledgeSignOut = useSessionStore((state) => state.acknowledgeSignOut);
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
      <header className="border-b border-border bg-surface-1">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 md:px-6">
          <NavLink to="/" className="flex items-center gap-3 font-display text-lg font-semibold">
            <BrandMark />
            Floorlight
          </NavLink>
          <nav aria-label="Navigation du site" className="flex flex-wrap items-center gap-1">
            {PUBLIC_LINKS.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  classNames(
                    LINK_CLASSES,
                    isActive ? "text-text" : "text-text-muted hover:text-text",
                  )
                }
              >
                {label}
              </NavLink>
            ))}
            <AccountLinks />
            <ThemeToggle />
          </nav>
        </div>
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
      <footer className="border-t border-border px-4 py-6 text-center text-xs text-text-muted">
        Floorlight — Projet Intégré ESPRIT, option Fintech, 2026-2027.
      </footer>
    </div>
  );
}
