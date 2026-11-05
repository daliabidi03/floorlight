import { useMemo } from "react";

import { usePublicPlaces } from "@/features/markets/hooks/usePublicPlaces";
import { PlanetStage } from "@/features/markets/planet3d/PlanetStage";
import { formatClock } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { SourceHint } from "@/shared/ui/SourceHint";

import { placeProvenance } from "../utils/provenance";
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
    <section aria-labelledby="planete" className="home-band-petrol relative overflow-hidden">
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
                  label={`${place.city ?? place.name} : ${formatClock(place.nextChangeAt, timezone)}`}
                  className="font-display text-2xl font-light tabular-nums"
                >
                  {formatClock(place.nextChangeAt, timezone)}
                </SourceHint>
              </li>
            ))}
          </ol>
        </div>
        <div className="relative mx-auto aspect-square w-[min(92vw,420px)] lg:col-span-6 lg:w-[min(52vw,720px)] lg:translate-x-[8%]">
          <div aria-hidden="true" className="prism-ring" />
          <div aria-hidden="true" className="sphere-core" />
          <PlanetStage className="relative size-full" />
          <div aria-hidden="true" className="sphere-glass" />
        </div>
      </div>
    </section>
  );
}
