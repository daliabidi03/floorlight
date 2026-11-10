import { useMemo } from "react";

import { usePublicPlaces } from "@/features/markets/hooks/usePublicPlaces";
import { PlanetStage } from "@/features/markets/planet3d/PlanetStage";
import { formatClock } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { SourceHint } from "@/shared/ui/SourceHint";

import { placeProvenance } from "../utils/provenance";
import { RESERVED_HEIGHTS } from "../utils/reserved-heights";
import { NEXT_CHANGE_VERBS, nextChangesOf } from "../utils/room-status";
import { HomeSectionTitle } from "./HomeSectionTitle";

const SHOWN_CHANGES = 4;

/**
 * La planète des marchés (EXT-11) : elle quitte le premier écran, où elle disputait la vidéo, pour
 * une section à elle (ADR-033 D2). À côté, les prochains changements de séance, à la minute.
 */
export function PlanetSection() {
  const { places } = usePublicPlaces();
  const timezone = usePreferencesStore((state) => state.timezone);
  const changes = useMemo(() => nextChangesOf(places, SHOWN_CHANGES), [places]);
  return (
    <section
      aria-labelledby="planete"
      className={classNames("home-band-petrol relative overflow-hidden", RESERVED_HEIGHTS.planet)}
    >
      <div className="mx-auto grid max-w-[1500px] grid-cols-1 items-center gap-10 px-4 py-20 md:px-8 md:py-28 lg:grid-cols-12">
        <div className="relative z-10 flex flex-col gap-8 lg:col-span-6">
          <HomeSectionTitle
            id="planete"
            title="La lumière fait le tour du monde."
            lead="Les prochains changements de séance, dans votre fuseau horaire."
          />
          <ol className="flex max-w-lg flex-col divide-y divide-[var(--hairline)]">
            {changes.map((place) => (
              <li key={place.code} className="flex items-baseline justify-between gap-4 py-3">
                <span>
                  {place.city ?? place.name} {NEXT_CHANGE_VERBS[place.nextSessionState]}
                </span>
                <SourceHint
                  provenance={placeProvenance(place)}
                  label={place.city ?? place.name}
                  className="font-display text-2xl font-normal lining-nums tabular-nums"
                >
                  {formatClock(place.nextChangeAt, timezone)}
                </SourceHint>
              </li>
            ))}
          </ol>
        </div>
        <div className="relative lg:col-span-6">
          <PlanetStage
            className="relative size-full"
            frameClassName="relative mx-auto aspect-square w-[min(92vw,420px)] lg:w-[min(52vw,720px)] lg:translate-x-[8%]"
          />
        </div>
      </div>
    </section>
  );
}
