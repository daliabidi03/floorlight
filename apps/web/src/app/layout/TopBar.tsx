import { UserRound } from "lucide-react";
import { Link } from "react-router";

import { PreferencesMenu } from "./PreferencesMenu";
import { SessionClock } from "./SessionClock";

/** Barre du haut : horloge de séance à gauche, préférences et profil à droite (docs/02 §7). */
export function TopBar() {
  return (
    <header className="flex h-14 items-center justify-between gap-4 border-b border-border bg-surface-1 px-4 lg:px-6">
      <SessionClock />
      <div className="flex items-center gap-1">
        <PreferencesMenu />
        <Link
          to="/profile"
          aria-label="Mon profil"
          className="inline-flex size-10 items-center justify-center rounded-field text-text-muted hover:bg-surface-2 hover:text-text"
        >
          <UserRound size={18} aria-hidden="true" />
        </Link>
      </div>
    </header>
  );
}
