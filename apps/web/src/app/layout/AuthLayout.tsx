import { Link, Outlet } from "react-router";

import { ThemeToggle } from "@/shared/ui/ThemeToggle";

import { AuthVideo } from "./AuthVideo";
import { BrandMark } from "./BrandMark";
import { DisclaimerBanner } from "./DisclaimerBanner";
import { Logotype } from "./Logotype";
import { useAcknowledgeSignOut } from "./useAcknowledgeSignOut";

/**
 * Connexion, inscription et liens reçus par e-mail (EXT-67) : un écran partagé, fixe, sans pied de
 * page. Sur un ordinateur, la vidéo d'un côté, le formulaire de l'autre, à la hauteur de la
 * fenêtre ; sur un téléphone, le formulaire seul. L'avertissement reste en haut (NFR-10).
 */
export function AuthLayout() {
  useAcknowledgeSignOut();
  return (
    <div className="flex min-h-svh flex-col bg-bg text-text md:h-svh md:overflow-hidden">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-field bg-accent px-4 py-2 text-accent-contrast focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Aller au contenu
      </a>
      <DisclaimerBanner status={null} />
      <div className="grid min-h-0 flex-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <AuthVideo />
        <div className="flex min-h-0 flex-col md:overflow-y-auto">
          <div className="flex items-center justify-between px-6 pt-5">
            <Link
              to="/"
              aria-label="Floorlight, page d'accueil"
              className="flex items-center gap-2.5"
            >
              <BrandMark size={28} />
              <Logotype height={19} />
            </Link>
            <ThemeToggle />
          </div>
          <main id="main-content" className="flex flex-1 items-center justify-center">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
