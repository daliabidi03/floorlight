import { PlaceDetailPage } from "./PlaceDetailPage";
import { PlacesRegistryPage } from "./PlacesRegistryPage";

/** Au moins un écran de haut : le pied de page ne remonte pas pendant le chargement (CLS nul). */
const PUBLIC_FRAME = "public-frame min-h-dvh py-12 md:py-16";

/** La liste des places pour un visiteur : le même écran, dans le cadre des pages publiques. */
export function PublicPlacesRegistryPage() {
  return (
    <div className={PUBLIC_FRAME}>
      <PlacesRegistryPage />
    </div>
  );
}

/** La fiche d'une place pour un visiteur. */
export function PublicPlaceDetailPage() {
  return (
    <div className={PUBLIC_FRAME}>
      <PlaceDetailPage />
    </div>
  );
}
