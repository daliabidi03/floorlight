import { LiveStatusBoard } from "@/features/home/components/LiveStatusBoard";
import { MarketsPlanet } from "@/features/markets/components/MarketsPlanet";
import { ScrollZoom } from "@/shared/ui/motion/ScrollZoom";

/** La planète des marchés (EXT-11) : la version interactive complète reste sur « Découvrir ». */
export function DiscoverPlanet() {
  return (
    <section
      aria-labelledby="planet-title"
      className="mx-auto max-w-[1500px] px-4 pb-16 md:px-8 md:pb-24"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
        <div className="flex flex-col gap-2 lg:col-span-8">
          <h2
            id="planet-title"
            className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-extralight tracking-[-0.03em]"
          >
            La planète des marchés
          </h2>
          <p className="max-w-3xl text-text-muted">
            Chaque place s'allume à son ouverture et s'éteint à sa clôture, à l'heure réelle.
            Choisissez une ville pour voir son heure locale et son état.
          </p>
        </div>
        <div className="lg:col-span-4">
          <LiveStatusBoard />
        </div>
      </div>
      <ScrollZoom className="mt-6">
        <MarketsPlanet variant="full" />
      </ScrollZoom>
    </section>
  );
}
