import { useMemo } from "react";

import { useNow } from "@/shared/lib/use-now";

import { usePublicPlaces } from "../hooks/usePublicPlaces";
import { placeHubs } from "../utils/planet";
import { PlanetMap } from "./PlanetMap";

const ONE_MINUTE_MS = 60_000;

/**
 * « La planète des marchés » en fond vivant de la page d'accueil (EXT-11, refonte 2) : la nuit qui
 * avance et les places qui s'allument, sans interaction ni texte. Décorative : la version
 * interactive, avec sa liste des places, est sur la page « Découvrir » et le tableau de bord.
 */
export function PlanetBackdrop() {
  const { places } = usePublicPlaces();
  const now = useNow(ONE_MINUTE_MS);
  const hubs = useMemo(() => placeHubs(places), [places]);
  return (
    <div aria-hidden="true" className="pointer-events-none select-none">
      <PlanetMap
        hubs={hubs}
        now={now}
        selectedCity={null}
        onSelect={() => undefined}
        summary=""
        isCompact
      />
    </div>
  );
}
