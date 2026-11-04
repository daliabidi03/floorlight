import { useSession } from "@/features/auth/hooks/useSession";
import { usePublicPlaces } from "@/features/markets/hooks/usePublicPlaces";
import { PlanetStage } from "@/features/markets/planet3d/PlanetStage";
import { methodHref, methodSourceName } from "@/features/sources/utils/methods";
import { formatClock, formatPlainNumber } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { trendOf } from "@/shared/lib/trend";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { Sparkline } from "@/shared/ui/charts/Sparkline";
import { MaskReveal } from "@/shared/ui/motion/MaskReveal";
import { SourceLink } from "@/shared/ui/SourceLink";

import { useMarketMovers } from "../hooks/useMarketOverview";
import { usePublicFigures } from "../hooks/usePublicFacts";
import { NEXT_CHANGE_VERBS, roomStatusOf } from "../utils/room-status";
import { GlassParallax } from "./GlassParallax";
import { SpectrumBeam } from "./SpectrumBeam";
import { SpectrumLegend } from "./SpectrumLegend";

/**
 * L'ouverture de la page d'accueil, direction « Verre et lumière » : le marché est de la lumière.
 * Elle traverse la planète et ressort décomposée en classes d'actifs ; des vitres posées devant
 * portent les chiffres réels et bougent à des profondeurs différentes.
 */
export function HomeHero() {
  const status = useSession();
  const { figures } = usePublicFigures();
  const { places } = usePublicPlaces();
  const { movers } = useMarketMovers("ONE_DAY", { assetClass: "EQUITY" });
  const timezone = usePreferencesStore((state) => state.timezone);
  const room = roomStatusOf(places);
  const leader = movers?.gainers[0] ?? null;
  const instruments = figures === null ? "—" : formatPlainNumber(figures.instruments);
  const placeCount = figures === null ? "—" : formatPlainNumber(figures.places);
  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate overflow-hidden border-b border-border"
    >
      <div aria-hidden="true" className="light-room -z-30" />
      <div className="relative mx-auto flex min-h-[calc(100svh-6rem)] max-w-[1500px] flex-col px-4 pt-10 pb-8 md:px-6 lg:pt-12 lg:pb-0">
        <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center gap-4 text-center">
          <MaskReveal
            as="h1"
            id="hero-title"
            text="Voyez clair dans les marchés."
            isImmediate
            className="font-display text-[clamp(2.7rem,6.6vw,6.2rem)] leading-[1.06] font-extralight tracking-[-0.045em] text-balance"
          />
          <p className="max-w-xl text-lg text-text">
            Négociez avec de l'argent virtuel sur{" "}
            <span className="font-numeric">{instruments}</span> actifs de{" "}
            <span className="font-numeric">{placeCount}</span> places, et voyez ce que chaque ordre
            coûte et risque.{" "}
            <SourceLink href={methodHref("catalogue")} sourceName={methodSourceName("catalogue")} />
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-3">
            {status === "authenticated" ? (
              <ButtonLink to="/dashboard">Ouvrir le simulateur</ButtonLink>
            ) : (
              <ButtonLink to="/register">Commencer gratuitement</ButtonLink>
            )}
            <ButtonLink to="/markets" variant="ghost">
              Voir les marchés
            </ButtonLink>
          </div>
        </div>

        <div className="relative mt-6 grid flex-1 grid-cols-1 gap-4 lg:mt-0 lg:block lg:min-h-[420px]">
          <SpectrumBeam />
          <div className="relative -z-10 mx-auto aspect-square w-[min(92vw,420px)] lg:absolute lg:top-[62%] lg:left-1/2 lg:w-[min(74vh,640px)] lg:-translate-x-1/2 lg:-translate-y-1/2">
            <div aria-hidden="true" className="prism-ring" />
            <PlanetStage className="size-full" />
            <div aria-hidden="true" className="sphere-glass" />
          </div>
          <GlassParallax
            depth={-22}
            className="flex flex-col gap-3 lg:absolute lg:top-[16%] lg:left-6 lg:w-72 xl:left-14"
          >
            <div className="glass-pane p-5">
              <p className="text-sm text-text-muted">Places ouvertes</p>
              <p className="font-display text-[3rem] leading-none font-extralight tracking-tight">
                {room.placeCount > 0 ? room.openCount : "—"}
                <span className="text-[1.5rem] text-text-muted"> sur {room.placeCount}</span>
              </p>
              {room.next !== null && (
                <p className="mt-2 text-sm text-text-muted">
                  {room.next.placeName} {NEXT_CHANGE_VERBS[room.next.becomes]} à{" "}
                  <span className="font-numeric text-text">
                    {formatClock(room.next.at, timezone)}
                  </span>
                </p>
              )}
            </div>
          </GlassParallax>
          <GlassParallax
            depth={14}
            className="lg:absolute lg:top-[56%] lg:left-20 lg:w-72 xl:left-40"
          >
            {leader !== null && (
              <div className="glass-pane flex items-center justify-between gap-3 p-5">
                <div className="min-w-0">
                  <p className="text-sm text-text-muted">En tête du jour</p>
                  <p className="truncate text-sm text-text">{leader.name}</p>
                  {leader.changeRatio !== null && (
                    <ChangeValue ratio={leader.changeRatio} className="text-lg" />
                  )}
                </div>
                <Sparkline
                  values={leader.points.map((point) => point.value)}
                  trend={trendOf(leader.changeRatio ?? 0)}
                  width={84}
                  height={40}
                />
              </div>
            )}
          </GlassParallax>
          <SpectrumLegend figures={figures} />
        </div>
      </div>
    </section>
  );
}
