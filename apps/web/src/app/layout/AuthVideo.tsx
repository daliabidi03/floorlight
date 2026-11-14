import { useReducedMotion } from "motion/react";
import { useState } from "react";

import { classNames } from "@/shared/lib/class-names";
import { useIsPageIdle } from "@/shared/lib/useIsPageIdle";

/** Noir et blanc, comme les autres images du site : les chiffres filmés restent une texture. */
const FRAMING = "absolute inset-0 size-full object-cover grayscale contrast-[1.05]";

function keepPoster() {
  return undefined;
}

/** Muette, elle démarre seule ; Safari veut `muted` posé sur l'élément lui-même. */
function startSilently(video: HTMLVideoElement | null) {
  if (video !== null) {
    video.muted = true;
    // Un refus (économie d'énergie) n'est pas une panne : l'image fixe reste. Certains moteurs
    // (anciens navigateurs, jsdom) ne rendent pas de promesse
    Promise.resolve(video.play()).catch(keepPoster);
  }
}

/**
 * Le fond de la connexion et de l'inscription (EXT-67, EXT-94) : un carnet d'ordres qui défile sur
 * un écran de marché, vidéo de Tima Miroshnichenko (licence Pexels, créditée dans Sources), en
 * plein écran, en boucle, muette, décorative. Un voile sombre la tient en retrait du panneau. L'image
 * fixe d'abord ; la vidéo une fois la page au repos ; avec « réduire les animations », l'image reste
 * et rien ne bouge.
 */
export function AuthVideo() {
  const isReduced = useReducedMotion() === true;
  const isIdle = useIsPageIdle();
  const [isPlaying, setIsPlaying] = useState(false);
  return (
    <div aria-hidden="true" className="auth-video absolute inset-0 -z-10">
      <picture>
        <source media="(max-width: 700px)" srcSet="/media/auth/marche-poster-640.webp" />
        <img
          src="/media/auth/marche-poster-960.webp"
          alt=""
          width={960}
          height={506}
          className={FRAMING}
        />
      </picture>
      {isIdle && !isReduced && (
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
          <source src="/media/auth/marche-960.mp4" type="video/mp4" />
        </video>
      )}
      {/* Le voile : la vidéo reste une ambiance, le logo ivoire reste lisible en haut à gauche */}
      <div className="absolute inset-0 bg-[color-mix(in_oklab,var(--d-night)_62%,transparent)]" />
    </div>
  );
}
