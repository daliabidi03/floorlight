import { Send } from "lucide-react";
import { Link } from "react-router";

import { UserMenu } from "@/features/auth/components/UserMenu";
import { ROLE_LABELS } from "@/features/auth/utils/roles";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { DaliButton } from "@/features/dali/components/DaliButton";
import { NotificationBell } from "@/features/notifications/components/NotificationBell";

import { classNames } from "@/shared/lib/class-names";
import { useMediaQuery } from "@/shared/lib/use-media-query";

import { AlertsChip } from "./AlertsChip";
import { BrandMark } from "./BrandMark";
import { GlobalSearch } from "./GlobalSearch";
import { SessionClock } from "./SessionClock";
import { TopBarLocation } from "./TopBarLocation";

/** Un téléphone : la recherche passe dans le dock du bas (docs/02 §7). */
const PHONE_QUERY = "(max-width: 767px)";
/** Dès 1 280 px, la recherche est un champ ; plus étroit, une icône (docs/02 §7, ADR-022 D12). */
const WIDE_QUERY = "(min-width: 1280px)";

/**
 * Barre du haut de l'application (EXT-89, EXT-132 ; refaite par EXT-236-R2, image 5, ADR-105 D2) :
 * trois zones sur 64 px, avec les marges du contenu de la page (32 px sur un grand écran).
 * - À gauche, où l'on est : la rubrique et la page (le logo sur un téléphone, sans barre latérale).
 * - Au centre-droit, la recherche globale, avec son raccourci.
 * - À droite, l'état de la séance et la provenance des données, puis agir : « Passer un ordre » (le
 *   seul bouton plein, émeraude), Dali (l'assistant, en violet IA), la cloche, enfin le compte
 *   (avatar, nom et rôle, menu).
 * Les libellés apparaissent selon la place réellement disponible (requêtes de conteneur : la barre
 * latérale repliée en laisse davantage) ; ce qui devient icône garde son nom pour les lecteurs
 * d'écran. Tient sans débordement dès 320 px de large.
 */
/** Le filet vertical entre deux groupes de la zone de droite (séance, agir, soi), quand la place le permet. */
function GroupDivider() {
  return (
    <span aria-hidden="true" className="hidden h-6 w-px shrink-0 bg-border @min-[88rem]:block" />
  );
}

export function TopBar() {
  const { account, hasPermission } = useCurrentUser();
  const [firstRole] = account?.roles ?? [];
  const roleLabel = firstRole === undefined ? null : (ROLE_LABELS[firstRole] ?? firstRole);
  const canReadMarkets = hasPermission("market:read");
  const canTrade = hasPermission("order:place");
  // Sur un téléphone, la recherche est dans le dock : une seule à la fois écoute ⌘K
  const isPhone = useMediaQuery(PHONE_QUERY);
  const isWide = useMediaQuery(WIDE_QUERY);
  return (
    <header className="app-topbar @container flex h-14 min-w-0 items-center gap-2 border-b border-border bg-surface-1 px-3 sm:px-4 lg:gap-5 lg:px-8">
      {/* Gauche : où l'on est (aligné sur le titre de la page, même marge). Sur un téléphone, la
          barre latérale n'est plus là : le logo mène à l'accueil */}
      <div className="flex min-w-0 shrink items-center">
        <Link
          to="/"
          aria-label="Floorlight, page d'accueil"
          className="shrink-0 max-[359px]:hidden md:hidden"
        >
          <BrandMark />
        </Link>
        {/* La page seule dès 44 rem de barre, la rubrique en plus dès 70 rem */}
        <div className="hidden min-w-0 @min-[44rem]:block">
          <TopBarLocation />
        </div>
      </div>
      {/* Centre : chercher un actif, une place, une page. Le champ prend la place qui reste (jusqu'à
          26 rem), centré entre l'emplacement et les actions ; « Rechercher » dès 8 rem, jamais
          coupé, le rappel du raccourci dès 11 rem, la loupe seule en dessous. Il cède avant
          l'emplacement, qui se lit en entier (V-15) ; plus étroit, une loupe encadrée collée aux
          actions */}
      {canReadMarkets && !isPhone && (
        <div className={isWide ? "mx-auto min-w-10 max-w-[26rem] flex-1" : "ml-auto shrink-0"}>
          <GlobalSearch variant={isWide ? "header" : "square"} />
        </div>
      )}
      {/* Droite, trois groupes séparés de 16 à 20 px : l'état du marché et des données ; agir (l'ordre,
          Dali) ; soi (alertes, cloche, compte) */}
      <div
        className={classNames(
          "flex shrink-0 items-center gap-2 @min-[42rem]:gap-3 @min-[88rem]:gap-4",
          // Sans champ de recherche, la loupe encadrée colle aux actions (elle porte la marge auto)
          (isWide || isPhone || !canReadMarkets) && "ml-auto",
        )}
      >
        <SessionClock canReadMarkets={canReadMarkets} />
        <GroupDivider />
        <div className="flex items-center gap-2">
          {canTrade && (
            <Link
              to="/trade"
              // Le nom reste celui de l'action ; « Ordre », visible quand la barre est étroite, en
              // fait partie (WCAG 2.5.3)
              aria-label="Passer un ordre"
              // Un bouton secondaire au contour émeraude (EXT-243, jury) : le bouton principal de chaque page
              // reste le seul plein de l'écran
              className="hidden h-(--control-md) w-(--control-md) shrink-0 items-center justify-center gap-2 rounded-field border border-accent text-sm font-semibold text-text hover:bg-accent/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:inline-flex @min-[42rem]:w-auto @min-[42rem]:px-3 @min-[46rem]:px-4"
            >
              <Send size={16} aria-hidden="true" className="shrink-0 @min-[46rem]:hidden" />
              <span className="hidden @min-[42rem]:inline @min-[46rem]:hidden">Ordre</span>
              <span className="hidden @min-[46rem]:inline">Passer un ordre</span>
            </Link>
          )}
          <DaliButton />
        </div>
        <GroupDivider />
        <div className="flex items-center gap-1 sm:gap-1.5">
          {canReadMarkets && <AlertsChip />}
          <NotificationBell />
          <UserMenu roleLabel={roleLabel} />
        </div>
      </div>
    </header>
  );
}
