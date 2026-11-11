import { Link } from "react-router";

import { UserMenu } from "@/features/auth/components/UserMenu";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { DaliButton } from "@/features/dali/components/DaliButton";
import { InstrumentSearch } from "@/features/markets/components/InstrumentSearch";
import { NotificationBell } from "@/features/notifications/components/NotificationBell";
import { ThemeToggle } from "@/shared/ui/ThemeToggle";

import { BrandMark } from "./BrandMark";
import { SessionClock } from "./SessionClock";

/**
 * Barre du haut (docs/02 §7) : horloge de séance et état des marchés à gauche ; recherche d'actif
 * en pilule (Ctrl+K), « Passer un ordre » en pilule dès 1 280 px (EXT-68), bouton de thème, cloche
 * des notifications (EXT-53) et compte à droite. Tient sans débordement dès 320 px de large.
 */
export function TopBar() {
  const { hasPermission } = useCurrentUser();
  const canReadMarkets = hasPermission("market:read");
  const canTrade = hasPermission("order:place");
  return (
    <header className="flex h-14 min-w-0 items-center justify-between gap-2 glass-bar border-b border-border px-2 sm:px-4 lg:px-6">
      {/* Sur un téléphone, la barre latérale n'est plus là : le logo mène ici à l'accueil. Sous
          360 px, il laisse sa place à Dali (EXT-84) ; la barre du bas mène au tableau de bord */}
      <Link
        to="/"
        aria-label="Floorlight, page d'accueil"
        className="shrink-0 max-[359px]:hidden md:hidden"
      >
        <BrandMark />
      </Link>
      <SessionClock canReadMarkets={canReadMarkets} />
      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
        {canReadMarkets && <InstrumentSearch />}
        {/* L'action principale du simulateur, en pilule, dès 1 280 px : à 1 024 px, elle chevauchait
            l'horloge de séance (parcours réel `responsive.spec.ts`, EXT-68) */}
        {canTrade && (
          <Link
            to="/trade"
            className="mx-1 hidden min-h-10 items-center rounded-full bg-accent px-4 text-sm font-medium text-accent-contrast hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent xl:inline-flex"
          >
            Passer un ordre
          </Link>
        )}
        {/* Sous 768 px, le thème se change dans le menu du compte : la cloche a pris sa place */}
        <span className="hidden md:inline-flex">
          <ThemeToggle />
        </span>
        <DaliButton />
        <NotificationBell />
        <UserMenu />
      </div>
    </header>
  );
}
