import { Link } from "react-router";

import { UserMenu } from "@/features/auth/components/UserMenu";
import { ROLE_LABELS } from "@/features/auth/utils/roles";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { DaliButton } from "@/features/dali/components/DaliButton";
import { NotificationBell } from "@/features/notifications/components/NotificationBell";

import { useMediaQuery } from "@/shared/lib/use-media-query";

import { AlertsChip } from "./AlertsChip";
import { BrandMark } from "./BrandMark";
import { GlobalSearch } from "./GlobalSearch";
import { SessionClock } from "./SessionClock";

/**
 * Barre du haut de l'application (EXT-89, EXT-132) : à gauche, la pastille de séance (l'heure, les
 * places en séance et le mode des données ; un clic en donne le détail) et les alertes de prix en
 * attente ; à droite, le seul bouton principal de l'écran (« Passer un ordre »), puis Dali, la
 * cloche (« 9+ » au plus) et le compte avec son avatar. La recherche est dans la barre latérale (et
 * dans le dock d'un téléphone). Tient sans débordement dès 320 px de large.
 */
/** Un téléphone : la recherche passe dans le dock du bas (docs/02 §7). */
const PHONE_QUERY = "(max-width: 767px)";

export function TopBar() {
  const { account, hasPermission } = useCurrentUser();
  const [firstRole] = account?.roles ?? [];
  const roleLabel = firstRole === undefined ? "" : (ROLE_LABELS[firstRole] ?? firstRole);
  const canReadMarkets = hasPermission("market:read");
  const canTrade = hasPermission("order:place");
  // Sur un téléphone, la recherche est dans le dock : une seule à la fois écoute ⌘K
  const isPhone = useMediaQuery(PHONE_QUERY);
  return (
    <header className="app-topbar flex h-16 min-w-0 items-center justify-between gap-2 border-b border-border bg-bg px-3 sm:px-4 lg:px-6">
      {/* Sur un téléphone, la barre latérale n'est plus là : le logo mène ici à l'accueil */}
      <Link
        to="/"
        aria-label="Floorlight, page d'accueil"
        className="shrink-0 max-[359px]:hidden md:hidden"
      >
        <BrandMark />
      </Link>
      <div className="flex min-w-0 items-center gap-2">
        {canReadMarkets && !isPhone && (
          <div className="w-44 shrink-0 xl:w-64">
            <GlobalSearch variant="header" />
          </div>
        )}
        <SessionClock canReadMarkets={canReadMarkets} />
        {canReadMarkets && <AlertsChip />}
      </div>
      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
        {canTrade && (
          <Link
            to="/trade"
            className="mr-2 hidden min-h-10 items-center rounded-full bg-text px-5 text-sm font-semibold text-bg hover:bg-pill-active focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:inline-flex"
          >
            Passer un ordre
          </Link>
        )}
        <DaliButton />
        <NotificationBell />
        <UserMenu />
        {/* Le rôle en badge, à côté du compte et hors de son bouton : le nom du bouton reste celui
            de son texte visible (EXT-196, WCAG 2.5.3) */}
        {roleLabel !== "" && (
          <span className="hidden rounded-full border border-border px-2 py-0.5 text-xs text-text-muted xl:inline">
            <span className="sr-only">Rôle : </span>
            {roleLabel}
          </span>
        )}
      </div>
    </header>
  );
}
