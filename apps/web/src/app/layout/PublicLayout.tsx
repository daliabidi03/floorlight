import { NavLink, Outlet } from "react-router";

import { classNames } from "@/shared/lib/class-names";

import { BrandMark } from "./BrandMark";
import { DisclaimerBanner } from "./DisclaimerBanner";
import { PreferencesMenu } from "./PreferencesMenu";

const PUBLIC_LINKS = [
  { to: "/dashboard", label: "Simulateur" },
  { to: "/design", label: "Design system" },
  { to: "/about", label: "À propos" },
];

/** Cadre des pages publiques : accueil, design system, à propos, connexion. */
export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-field bg-accent px-4 py-2 text-accent-contrast focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Aller au contenu
      </a>
      <DisclaimerBanner />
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
                    "inline-flex min-h-10 items-center rounded-field px-3 text-sm",
                    isActive ? "text-text" : "text-text-muted hover:text-text",
                  )
                }
              >
                {label}
              </NavLink>
            ))}
            <PreferencesMenu />
          </nav>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <Outlet />
      </main>
      <footer className="border-t border-border px-4 py-6 text-center text-xs text-text-muted">
        Floorlight — Projet Intégré ESPRIT, option Fintech, 2026-2027.
      </footer>
    </div>
  );
}
