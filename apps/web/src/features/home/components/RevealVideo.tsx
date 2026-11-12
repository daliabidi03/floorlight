import { useReducedMotion } from "motion/react";
import { useRef, useState } from "react";

import { classNames } from "@/shared/lib/class-names";
import { useIsNearViewport } from "@/shared/lib/useIsNearViewport";
import { isRenderingLight } from "@/shared/lib/useLightRenderingMark";

const POSTER_SMALL = "/media/hero/hero-poster-640.webp";
const POSTER_LARGE = "/media/hero/hero-poster-1280.webp";
const SMALL_SCREEN = "(max-width: 640px)";
/** La vidéo se prépare un écran avant d'arriver : elle joue déjà quand la révélation commence. */
const APPROACH_PX = 900;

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
 * Le port de Hong Kong de nuit (ADR-033 D2, vidéo de Lam Bill sur Pexels, créditée sur la page des
 * sources), dans le deuxième étage de l'accueil (ADR-063 D1). L'image fixe, chargée à l'approche,
 * d'abord ; la vidéo ensuite, en fondu dès sa première image. Avec « réduire les animations », sur
 * une connexion économe ou sans carte graphique, l'image reste.
 */
export function RevealVideo() {
  const frame = useRef<HTMLDivElement>(null);
  const isNear = useIsNearViewport(frame, APPROACH_PX);
  const isReduced = useReducedMotion() === true;
  const [isPlaying, setIsPlaying] = useState(false);
  const canPlay = isNear && !isReduced && !isConnectionFrugal() && !isRenderingLight();
  return (
    <div ref={frame} aria-hidden="true" className="d-reveal__video">
      <picture>
        <source media={SMALL_SCREEN} srcSet={POSTER_SMALL} />
        <img src={POSTER_LARGE} alt="" width={1280} height={720} loading="lazy" decoding="async" />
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
          className={classNames("d-reveal__film", isPlaying && "is-playing")}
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
