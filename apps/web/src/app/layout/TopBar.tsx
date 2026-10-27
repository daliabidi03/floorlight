import { UserMenu } from "@/features/auth/components/UserMenu";

import { PreferencesMenu } from "./PreferencesMenu";
import { SessionClock } from "./SessionClock";

/** Barre du haut : horloge de séance à gauche, préférences et compte à droite (docs/02 §7). */
export function TopBar() {
  return (
    <header className="flex h-14 items-center justify-between gap-4 border-b border-border bg-surface-1 px-4 lg:px-6">
      <SessionClock />
      <div className="flex items-center gap-1">
        <PreferencesMenu />
        <UserMenu />
      </div>
    </header>
  );
}
