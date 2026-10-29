import { Outlet } from "react-router";

import { SessionPending } from "@/features/auth/components/SessionPending";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { TickerBand } from "@/features/markets/components/TickerBand";
import { useRiskAlertNotices } from "@/features/portfolios/hooks/useRiskAlertNotices";
import { usePreferencesSync } from "@/features/profile/hooks/usePreferencesSync";
import { useOrderUpdates } from "@/features/trading/hooks/useOrderUpdates";

import { DisclaimerBanner } from "./DisclaimerBanner";
import { PageTransition } from "./PageTransition";
import { LiveDisclaimerBanner } from "./LiveDisclaimerBanner";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

/**
 * Cadre de l'application connectée : barre latérale, avertissement, barre du haut, bandeau des
 * cotations, contenu. La connexion temps réel (WebSocket) est ouverte une fois pour toute la
 * session (Providers), pages publiques comprises.
 */
export function AppShell() {
  usePreferencesSync();
  const { hasPermission, isAwaitingFirstAnswer } = useCurrentUser();
  // Exécutions en direct (TRD-03), où que l'on soit dans l'application
  useOrderUpdates(hasPermission("order:place"));
  // Alertes de risque en direct (RSK-04) : le marché peut faire dépasser une limite à tout moment
  useRiskAlertNotices(hasPermission("portfolio:manage"));
  // Sans le profil, les permissions sont inconnues : navigation, bandeau et horloge apparaîtraient
  // après coup et feraient tout bouger. Le cadre attend la première réponse du profil, et seulement
  // elle : ensuite il reste en place (une erreur s'explique à l'écran, une relecture ne le démonte
  // pas, sinon chaque nouvel abonné relancerait la lecture, sans fin).
  if (isAwaitingFirstAnswer) {
    return <SessionPending message="Ouverture de votre espace…" />;
  }
  return (
    <div className="flex min-h-screen bg-bg text-text">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-field bg-accent px-4 py-2 text-accent-contrast focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Aller au contenu
      </a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        {hasPermission("market:read") ? (
          <LiveDisclaimerBanner />
        ) : (
          <DisclaimerBanner status={null} />
        )}
        <TopBar />
        {hasPermission("market:read") && <TickerBand />}
        {/* isolate : la grille de terminal reste derrière le contenu, sans passer devant le texte */}
        <main
          id="main-content"
          tabIndex={-1}
          className="relative isolate flex-1 p-4 outline-none md:p-6 lg:p-8"
        >
          <div
            aria-hidden="true"
            className="terminal-grid pointer-events-none absolute inset-x-0 top-0 -z-10 h-72"
          />
          {/* Une seule largeur pour tous les écrans : chaque titre commence au même endroit */}
          <div className="mx-auto w-full max-w-6xl">
            <PageTransition>
              <Outlet />
            </PageTransition>
          </div>
        </main>
      </div>
    </div>
  );
}
