import { useReducedMotion } from "motion/react";
import { useState } from "react";

import { classNames } from "@/shared/lib/class-names";
import { useIsPageIdle } from "@/shared/lib/useIsPageIdle";
import { useMediaQuery } from "@/shared/lib/use-media-query";

import { AUTH_VIDEO_URL } from "@/features/sources/utils/credits";

const FRAMING = "absolute inset-0 size-full object-cover";
/** Le panneau de la vidéo paraît à partir de 768 px (`md`). */
const PANEL_SHOWN = "(min-width: 768px)";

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
 * Le visuel de la connexion et de l'inscription (EXT-67) : un carnet d'ordres qui défile sur un
 * écran de marché, vidéo de Tima Miroshnichenko (licence Pexels), en boucle, muette, décorative.
 * L'image fixe d'abord ; la vidéo une fois la page au repos ; avec « réduire les animations »,
 * l'image reste et rien ne bouge.
 */
export function AuthVideo() {
  const isReduced = useReducedMotion() === true;
  const isIdle = useIsPageIdle();
  // Sur un téléphone, le panneau est caché : la vidéo n'est ni chargée ni jouée
  const isPanelShown = useMediaQuery(PANEL_SHOWN);
  const [isPlaying, setIsPlaying] = useState(false);
  return (
    <div
      aria-hidden="true"
      className="relative hidden overflow-hidden bg-[var(--night-0)] md:block"
    >
      <picture>
        <source media="(max-width: 1100px)" srcSet="/media/auth/marche-poster-640.webp" />
        <img
          src="/media/auth/marche-poster-960.webp"
          alt=""
          width={960}
          height={506}
          className={FRAMING}
        />
      </picture>
      {isIdle && !isReduced && isPanelShown && (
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
      {/* Un voile : la vidéo reste discrète, jamais lue comme des données */}
      {/* Un voile sur toute l'image : les chiffres de l'écran filmé se lisent comme une texture, jamais
          comme des cours (critique de design du lot C) ; sans flou, rien à recalculer à chaque image */}
      <div className="absolute inset-0 bg-[color-mix(in_oklab,var(--night-0)_40%,transparent)]" />
      <div className="absolute inset-0 bg-gradient-to-t from-[var(--night-0)] via-[color-mix(in_oklab,var(--night-0)_45%,transparent)] to-transparent" />
      <p className="absolute right-6 bottom-5 left-6 text-xs text-white/70">
        Vidéo d'ambiance :{" "}
        <a
          href={AUTH_VIDEO_URL}
          target="_blank"
          rel="noopener noreferrer"
          tabIndex={-1}
          className="underline underline-offset-2"
        >
          Tima Miroshnichenko, Pexels
        </a>
        .
      </p>
    </div>
  );
}
