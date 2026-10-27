import { Outlet } from "react-router";

import { usePreferencesSync } from "@/features/profile/hooks/usePreferencesSync";

import { DisclaimerBanner } from "./DisclaimerBanner";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

/** Cadre de l'application connectée : barre latérale, avertissement, barre du haut, contenu. */
export function AppShell() {
  usePreferencesSync();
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
        <DisclaimerBanner />
        <TopBar />
        <main id="main-content" tabIndex={-1} className="flex-1 p-4 outline-none md:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
