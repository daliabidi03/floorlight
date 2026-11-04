import { useSession } from "@/features/auth/hooks/useSession";
import { PlanetStage } from "@/features/markets/planet3d/PlanetStage";
import { methodHref, methodSourceName } from "@/features/sources/utils/methods";
import { formatPlainNumber } from "@/shared/i18n/format";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { MaskReveal } from "@/shared/ui/motion/MaskReveal";
import { SourceLink } from "@/shared/ui/SourceLink";

import { usePublicFigures } from "../hooks/usePublicFacts";
import { GlassParallax } from "./GlassParallax";
import { LiveRoomStatus } from "./LiveRoomStatus";
import { SpectrumBeam } from "./SpectrumBeam";
import { SpectrumLegend } from "./SpectrumLegend";
import { TopMoverPane } from "./TopMoverPane";

/** Largeurs fixes : dans une phrase centrée, le moindre écart déplacerait toute la ligne. */
const INSTRUMENTS_CLASSES = "inline-block w-[4.5ch] text-left font-numeric text-text";
const PLACES_CLASSES = "inline-block w-[2ch] text-left font-numeric text-text";

/**
 * L'ouverture de la page d'accueil, direction « Verre et lumière » (docs/02) : le marché est de la
 * lumière. Elle traverse la planète et ressort décomposée en classes d'actifs ; des vitres posées
 * devant portent les chiffres réels et bougent à des profondeurs différentes.
 */
export function HomeHero() {
  const status = useSession();
  const { figures } = usePublicFigures();
  const instruments = figures === null ? "—" : formatPlainNumber(figures.instruments);
  const places = figures === null ? "—" : formatPlainNumber(figures.places);
  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate overflow-hidden border-b border-border"
    >
      <div className="relative mx-auto flex min-h-[calc(100svh-6rem)] max-w-[1500px] flex-col px-4 pt-10 pb-8 md:px-6 lg:pt-12 lg:pb-0">
        <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center gap-4 text-center">
          <MaskReveal
            as="h1"
            id="hero-title"
            text="Voyez clair dans les marchés."
            isImmediate
            className="font-display text-[clamp(2.7rem,6.6vw,6.2rem)] leading-[1.06] font-extralight tracking-[-0.045em] text-balance"
          />
          <p className="max-w-2xl text-lg text-text">
            Négociez avec de l'argent virtuel sur{" "}
            <span className={INSTRUMENTS_CLASSES}>{instruments}</span> actions, obligations,
            matières premières et devises de <span className={PLACES_CLASSES}>{places}</span>{" "}
            places, et voyez ce que chaque ordre coûte et risque.{" "}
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
          {status !== "authenticated" && (
            <p className="-mt-2 text-xs text-text-muted">0 €, sans carte bancaire</p>
          )}
        </div>

        <div className="relative mt-6 grid flex-1 grid-cols-1 gap-4 lg:mt-0 lg:block lg:min-h-[420px]">
          <SpectrumBeam />
          <div className="relative -z-10 mx-auto aspect-square w-[min(92vw,420px)] lg:absolute lg:[mask-image:linear-gradient(to_bottom,black_70%,transparent_97%)] lg:top-[68%] lg:left-1/2 lg:w-[min(74vh,640px)] lg:-translate-x-1/2 lg:-translate-y-1/2">
            <div aria-hidden="true" className="prism-ring" />
            <div aria-hidden="true" className="sphere-core" />
            <PlanetStage className="relative size-full" />
            <div aria-hidden="true" className="sphere-glass" />
          </div>
          <GlassParallax
            depth={-22}
            className="lg:absolute lg:top-[4%] lg:left-6 lg:w-72 xl:left-14"
          >
            <div className="glass-pane px-5 py-3">
              <LiveRoomStatus />
            </div>
          </GlassParallax>
          <GlassParallax
            depth={14}
            className="lg:absolute lg:top-[42%] lg:left-6 lg:w-72 xl:left-14"
          >
            <TopMoverPane />
          </GlassParallax>
          <SpectrumLegend figures={figures} />
        </div>
      </div>
    </section>
  );
}
