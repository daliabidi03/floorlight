import { Outlet } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { TickerBand } from "@/features/markets/components/TickerBand";
import { useRiskAlertNotices } from "@/features/portfolios/hooks/useRiskAlertNotices";
import { usePreferencesSync } from "@/features/profile/hooks/usePreferencesSync";
import { useOrderUpdates } from "@/features/trading/hooks/useOrderUpdates";
import { useRealtimeConnection } from "@/shared/lib/realtime/use-realtime-connection";

import { DisclaimerBanner } from "./DisclaimerBanner";
import { PageTransition } from "./PageTransition";
import { LiveDisclaimerBanner } from "./LiveDisclaimerBanner";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

/**
 * Cadre de l'application connectée : barre latérale, avertissement, barre du haut, bandeau des
 * cotations, contenu. La connexion temps réel (WebSocket) vit aussi longtemps que ce cadre.
 */
export function AppShell() {
  usePreferencesSync();
  useRealtimeConnection();
  const { hasPermission } = useCurrentUser();
  // Exécutions en direct (TRD-03), où que l'on soit dans l'application
  useOrderUpdates(hasPermission("order:place"));
  // Alertes de risque en direct (RSK-04) : le marché peut faire dépasser une limite à tout moment
  useRiskAlertNotices(hasPermission("portfolio:manage"));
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
        <main id="main-content" tabIndex={-1} className="flex-1 p-4 outline-none md:p-6 lg:p-8">
          <PageTransition>
            <Outlet />
          </PageTransition>
        </main>
      </div>
    </div>
  );
}
