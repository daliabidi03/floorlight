import { NavLink } from "react-router";

import { useSession } from "@/features/auth/hooks/useSession";
import { classNames } from "@/shared/lib/class-names";
import { ButtonLink } from "@/shared/ui/ButtonLink";

import { NAV_LINK_CLASSES } from "./nav-link-classes";
import { PublicAccountMenu } from "./PublicAccountMenu";

/**
 * Les boutons de droite de la barre publique, selon l'état de connexion (EXT-98) :
 * - visiteur : « Se connecter » (lien discret) et « Commencer gratuitement » (bouton principal) ;
 * - connecté : « Ouvrir le simulateur » (bouton principal) et l'avatar avec son menu.
 * Pendant la vérification de la session, la place est réservée, vide : rien ne clignote, aucun
 * bouton n'apparaît pour disparaître ensuite. La largeur de la place est celle du plus large des
 * deux états, calée à droite : le reste de la barre ne bouge jamais. Hors de la chorégraphie
 * d'apparition de l'accueil (EXT-92).
 */
export function PublicHeaderActions() {
  const status = useSession();
  return (
    <div
      data-session-state={status}
      className="flex min-w-[12.5rem] items-center justify-end gap-1 md:min-w-[18.5rem]"
    >
      {status === "authenticated" && (
        <>
          <ButtonLink to="/dashboard" size="sm" className="shrink-0 whitespace-nowrap">
            Ouvrir le simulateur
          </ButtonLink>
          <PublicAccountMenu />
        </>
      )}
      {(status === "anonymous" || status === "signed-out") && (
        <>
          <NavLink to="/login" className={classNames(NAV_LINK_CLASSES, "max-md:hidden")}>
            Se connecter
          </NavLink>
          <ButtonLink to="/register" size="sm" className="shrink-0 whitespace-nowrap">
            Commencer gratuitement
          </ButtonLink>
        </>
      )}
    </div>
  );
}
