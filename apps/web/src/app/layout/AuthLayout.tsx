import { Link, Outlet } from "react-router";

import { useSpace } from "@/shared/lib/space";

import { AuthVideo } from "./AuthVideo";
import { BrandMark } from "./BrandMark";
import { Logotype } from "./Logotype";
import { useAcknowledgeSignOut } from "./useAcknowledgeSignOut";

/**
 * Connexion, inscription et liens reçus par e-mail (EXT-67, EXT-94) : une page fixe, qui ne défile
 * jamais, à aucune taille. La vidéo occupe tout l'écran, assombrie ; le formulaire est posé devant,
 * sur un panneau de papier opaque (contraste AA quel que soit l'instant de la vidéo). À partir de
 * 1 024 px, le panneau se range à droite et laisse voir la vidéo. Ni pied de page ni bandeau : la
 * mention « argent virtuel, aucun conseil » est sur toutes les autres pages, et le crédit de la
 * vidéo dans Sources (demande du 13/11/2026).
 */
export function AuthLayout() {
  useSpace("public");
  useAcknowledgeSignOut();
  return (
    <div className="auth-stage fixed inset-0 isolate flex flex-col overflow-hidden bg-[var(--d-night)] text-text">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-field bg-accent px-4 py-2 text-accent-contrast focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Aller au contenu
      </a>
      <AuthVideo />
      {/* À partir de 1 024 px, le logo flotte en haut à gauche : le panneau, à droite, a toute la hauteur */}
      <div className="flex shrink-0 items-center px-5 pt-3 sm:px-8 sm:pt-6 lg:absolute lg:top-0 lg:left-0">
        <Link
          to="/"
          aria-label="Floorlight, page d'accueil"
          className="auth-stage__brand flex min-h-11 items-center gap-2.5"
        >
          <BrandMark size={28} />
          <Logotype height={19} />
        </Link>
      </div>
      <main
        id="main-content"
        className="flex min-h-0 flex-1 items-center justify-center px-4 pt-1 pb-3 sm:px-8 sm:pb-8 lg:justify-end lg:py-4 lg:pr-[max(2rem,6vw)]"
      >
        <Outlet />
      </main>
    </div>
  );
}
