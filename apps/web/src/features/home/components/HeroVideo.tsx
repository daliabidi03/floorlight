import { useReducedMotion } from "motion/react";
import { useState } from "react";

import { usePlanetTurn } from "@/features/markets/planet3d/usePlanetTurn";
import { classNames } from "@/shared/lib/class-names";
import { useIsPageIdle } from "@/shared/lib/useIsPageIdle";
import { isRenderingLight } from "@/shared/lib/useLightRenderingMark";

const POSTER_SMALL = "/media/hero/hero-poster-640.webp";
const POSTER_LARGE = "/media/hero/hero-poster-1280.webp";
const SMALL_SCREEN = "(max-width: 640px)";
/** Le port occupe la gauche de l'image : les tours restent à l'écran sur un téléphone. */
const FRAMING = "absolute inset-0 size-full object-cover object-[32%_50%]";

interface NetworkInformation {
  saveData?: boolean;
  effectiveType?: string;
}

/** Sur une connexion économe ou lente, l'image fixe suffit. */
function isConnectionFrugal(): boolean {
  const { connection } = navigator as Navigator & { connection?: NetworkInformation };
  return connection?.saveData === true || /(^|-)2g$|^3g$/.test(connection?.effectiveType ?? "");
}

function keepPoster() {
  return undefined;
}

/** Une vidéo muette démarre seule partout, mais Safari veut `muted` posé sur l'élément lui-même. */
function startSilently(video: HTMLVideoElement | null) {
  if (video !== null) {
    video.muted = true;
    // Un refus (mode économie d'énergie d'un iPhone) n'est pas une panne : l'image fixe reste
    video.play().catch(keepPoster);
  }
}

/**
 * Le fond du premier écran (ADR-033 D2) : le port de Hong Kong de nuit, vidéo de Lam Bill (Pexels),
 * en boucle permanente. L'image fixe s'affiche d'abord : c'est elle que mesure le premier affichage.
 * La vidéo arrive une fois la page au repos, et sur téléphone au premier geste ou après quelques
 * secondes ; elle passe devant en fondu dès sa première image. Avec « réduire les animations », sur
 * une connexion économe ou sans carte graphique, l'image reste.
 */
export function HeroVideo() {
  const isReduced = useReducedMotion() === true;
  const isIdle = useIsPageIdle();
  const isItsTurn = usePlanetTurn();
  const [isPlaying, setIsPlaying] = useState(false);
  const canPlay = isIdle && isItsTurn && !isReduced && !isConnectionFrugal() && !isRenderingLight();
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-20">
      <picture>
        <source media={SMALL_SCREEN} srcSet={POSTER_SMALL} />
        <img
          src={POSTER_LARGE}
          alt=""
          width={1280}
          height={720}
          fetchPriority="high"
          className={FRAMING}
        />
      </picture>
      {canPlay && (
        <video
          ref={startSilently}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          disablePictureInPicture
          tabIndex={-1}
          onPlaying={() => {
            setIsPlaying(true);
          }}
          className={classNames(
            FRAMING,
            "transition-opacity duration-[var(--duration-ample)]",
            isPlaying ? "opacity-100" : "opacity-0",
          )}
        >
          <source media={SMALL_SCREEN} src="/media/hero/hero-640.webm" type="video/webm" />
          <source media={SMALL_SCREEN} src="/media/hero/hero-640.mp4" type="video/mp4" />
          <source src="/media/hero/hero-1280.webm" type="video/webm" />
          <source src="/media/hero/hero-1280.mp4" type="video/mp4" />
        </video>
      )}
    </div>
  );
}
