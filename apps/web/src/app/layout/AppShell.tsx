import { createElement } from "react";
import { Outlet, useLocation } from "react-router";

import { SessionPending } from "@/features/auth/components/SessionPending";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { TickerBand } from "@/features/markets/components/TickerBand";
import { GuidedTour } from "@/features/tour/components/GuidedTour";
import { useRiskAlertNotices } from "@/features/portfolios/hooks/useRiskAlertNotices";
import { useStressJobNotices } from "@/features/stress-testing/hooks/useStressJobNotices";
import { useOrderUpdates } from "@/features/trading/hooks/useOrderUpdates";
import { useLightRenderingMark } from "@/shared/lib/useLightRenderingMark";
import { TERMINAL_SHELL, useSpace, useTerminalShell } from "@/shared/lib/space";
import { useMediaQuery } from "@/shared/lib/use-media-query";
import { GlassSurface } from "@/shared/ui/GlassSurface";
import { PageIconContext, PageSectionContext, PageStepsContext } from "@/shared/ui/page-section";
import { ReadingProgress } from "@/shared/ui/motion/ReadingProgress";

import { canOpen } from "../navigation";
import { pageStepsOf } from "../page-steps";
import { screenIconAt, screenLocation } from "../screen-location";
import { BottomNavigation } from "./BottomNavigation";
import { DisclaimerBanner } from "./DisclaimerBanner";
import { PageTransition } from "./PageTransition";
import { LiveDisclaimerBanner } from "./LiveDisclaimerBanner";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

/** Les écrans où l'on suit le marché : la bande des cotations n'est que là (ADR-115). */
const TICKER_PATHS = ["/dashboard", "/markets"];

/** Un téléphone : la navigation passe en bas de l'écran (docs/02 §7). */
const PHONE_QUERY = "(max-width: 767px)";

/**
 * Cadre de l'application connectée : barre latérale (en bas sur un téléphone), avertissement, barre du haut, bandeau des
 * cotations, contenu. La connexion temps réel (WebSocket) et la synchronisation des préférences
 * sont ouvertes une fois pour toute la session (Providers), pages publiques comprises.
 */
export function AppShell() {
  const { hasPermission, isAwaitingFirstAnswer } = useCurrentUser();
  const isPhone = useMediaQuery(PHONE_QUERY);
  // L'application, toujours en sombre (EXT-88), y compris pendant l'ouverture de l'espace
  useSpace("app");
  // Le design « Terminal institutionnel », limité à la coque et à ses portails (ADR-096 D1)
  useTerminalShell();
  useLightRenderingMark();
  // Exécutions en direct (TRD-03), où que l'on soit dans l'application
  useOrderUpdates(hasPermission("order:place"));
  // Alertes de risque en direct (RSK-04) : le marché peut faire dépasser une limite à tout moment
  useRiskAlertNotices(hasPermission("portfolio:manage"));
  // La fin d'un stress test, même après avoir quitté sa page (EXT-175)
  useStressJobNotices(hasPermission("stress_test:run"));
  // La rubrique de la page ouverte, la même que l'emplacement de la barre du haut (EXT-242, B.3)
  const { pathname } = useLocation();
  const hasTicker = TICKER_PATHS.some((path) => pathname.startsWith(path));
  const steps = screenLocation(pathname, (path) => canOpen(path, hasPermission));
  const pageIcon = screenIconAt(pathname);
  // Le mode d'emploi de la page, celui du rôle qui la lit (EXT-250)
  const pageSteps = pageStepsOf(pathname, hasPermission);
  const section = steps.length > 1 ? (steps[0]?.label ?? null) : null;
  // Sans le profil, les permissions sont inconnues : navigation, bandeau et horloge apparaîtraient
  // après coup et feraient tout bouger. Le cadre attend la première réponse du profil, et seulement
  // elle : ensuite il reste en place (une erreur s'explique à l'écran, une relecture ne le démonte
  // pas, sinon chaque nouvel abonné relancerait la lecture, sans fin).
  if (isAwaitingFirstAnswer) {
    return (
      <div data-shell={TERMINAL_SHELL}>
        <SessionPending message="Ouverture de votre espace…" />
      </div>
    );
  }
  return (
    <div data-shell={TERMINAL_SHELL} className="relative isolate flex min-h-screen bg-bg text-text">
      <GuidedTour />
      {/* La barre de progression des pages longues (EXT-109), au-dessus de tout */}
      <ReadingProgress />
      <a
        href="#main-content"
        className="sr-only z-50 rounded-field bg-accent px-4 py-2 text-accent-contrast focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Aller au contenu
      </a>
      {isPhone ? <BottomNavigation /> : <Sidebar />}
      <div className="flex min-w-0 flex-1 flex-col">
        {hasPermission("market:read") ? (
          <LiveDisclaimerBanner />
        ) : (
          <DisclaimerBanner status={null} />
        )}
        <TopBar />
        {/* Ailleurs, la hauteur va à l'état et à l'action ; sur téléphone, à Marchés seulement */}
        {hasPermission("market:read") && hasTicker && (
          <div className={pathname.startsWith("/markets") ? undefined : "max-md:hidden"}>
            <TickerBand />
          </div>
        )}
        {/* isolate : la grille de terminal reste derrière le contenu, sans passer devant le texte */}
        <main
          id="main-content"
          tabIndex={-1}
          // Sur un téléphone, de la place pour la barre du bas : rien ne reste caché dessous. 24 px
          // autour du contenu dès la tablette, l'écart entre sections (EXT-242, B.2)
          className="relative isolate flex-1 p-4 pb-24 outline-none md:p-6"
        >
          {/* Une seule largeur pour tous les écrans : chaque titre commence au même endroit */}
          <div className="mx-auto w-full max-w-[1360px]">
            <GlassSurface>
              <PageTransition>
                {/* La rubrique de la page en sur-titre de son en-tête (EXT-242, B.3) */}
                <PageSectionContext.Provider value={section}>
                  <PageIconContext.Provider
                    value={pageIcon === undefined ? null : createElement(pageIcon)}
                  >
                    <PageStepsContext.Provider
                      value={pageSteps === null ? null : { pathname, steps: pageSteps }}
                    >
                      <Outlet />
                    </PageStepsContext.Provider>
                  </PageIconContext.Provider>
                </PageSectionContext.Provider>
              </PageTransition>
            </GlassSurface>
          </div>
        </main>
      </div>
    </div>
  );
}
