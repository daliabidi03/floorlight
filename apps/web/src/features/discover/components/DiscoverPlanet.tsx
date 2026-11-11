import { MarketsPlanet } from "@/features/markets/components/MarketsPlanet";

/** La planète des marchés (EXT-11) : la version interactive complète reste sur « Découvrir ». */
export function DiscoverPlanet() {
  return (
    <section
      aria-labelledby="planet-title"
      className="mx-auto max-w-[1500px] px-4 pb-16 md:px-8 md:pb-24"
    >
      <div className="flex flex-col gap-2">
        <h2
          id="planet-title"
          className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-light tracking-[-0.02em]"
        >
          La planète des marchés
        </h2>
        <p className="max-w-3xl text-text-muted">
          Chaque place s'allume à son ouverture et s'éteint à sa clôture, à l'heure réelle.
          Choisissez une ville pour voir son heure locale et son état.
        </p>
      </div>
      {/* Sans zoom au défilement : un bloc qu'on manipule reste aligné sur la page (lot E) */}
      <div className="mt-6">
        <MarketsPlanet variant="full" />
      </div>
    </section>
  );
}
