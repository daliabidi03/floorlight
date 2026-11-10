import { Link } from "react-router";

import { UserMenu } from "@/features/auth/components/UserMenu";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { InstrumentSearch } from "@/features/markets/components/InstrumentSearch";
import { NotificationBell } from "@/features/notifications/components/NotificationBell";
import { ThemeToggle } from "@/shared/ui/ThemeToggle";

import { BrandMark } from "./BrandMark";
import { SessionClock } from "./SessionClock";

/**
 * Barre du haut (docs/02 §7) : horloge de séance et état des marchés à gauche ; recherche d'actif
 * (Ctrl+K), bouton de thème, cloche des notifications (EXT-53) et compte à droite. Tient sans débordement dès 320 px de large.
 */
export function TopBar() {
  const { hasPermission } = useCurrentUser();
  const canReadMarkets = hasPermission("market:read");
  return (
    <header className="flex h-14 min-w-0 items-center justify-between gap-2 glass-bar border-b border-border px-2 sm:px-4 lg:px-6">
      {/* Sur un téléphone, la barre latérale n'est plus là : le logo mène ici à l'accueil */}
      <Link to="/" aria-label="Floorlight, page d'accueil" className="shrink-0 md:hidden">
        <BrandMark />
      </Link>
      <SessionClock canReadMarkets={canReadMarkets} />
      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
        {canReadMarkets && <InstrumentSearch />}
        {/* Sous 768 px, le thème se change dans le menu du compte : la cloche a pris sa place */}
        <span className="hidden md:inline-flex">
          <ThemeToggle />
        </span>
        <NotificationBell />
        <UserMenu />
      </div>
    </header>
  );
}
