import { useReducedMotion } from "motion/react";
import { useRef, useState } from "react";

import { classNames } from "@/shared/lib/class-names";
import { useIsNearViewport } from "@/shared/lib/useIsNearViewport";
import { useIsPageIdle } from "@/shared/lib/useIsPageIdle";
import { isRenderingLight } from "@/shared/lib/useLightRenderingMark";

const SMALL_SCREEN = "(max-width: 640px)";
/** La vidéo se prépare un écran avant d'arriver : elle joue déjà quand on la voit. */
const APPROACH_PX = 900;

interface NetworkInformation {
  saveData?: boolean;
  effectiveType?: string;
}

/** Un fichier vidéo, pour un petit ou un grand écran. */
export interface VideoFile {
  src: string;
  type: "video/webm" | "video/mp4";
  isSmall?: boolean;
}

interface AmbientVideoProps {
  className: string;
  filmClassName: string;
  poster: { small: string; large: string; width: number; height: number };
  files: VideoFile[];
  /** Le premier écran : l'image fixe passe avant tout, la vidéo attend que la page soit au repos. */
  isFirstScreen?: boolean;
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
    Promise.resolve(video.play()).catch(keepPoster);
  }
}

/**
 * Une vidéo d'ambiance de l'accueil, muette et en boucle : l'image fixe d'abord, la vidéo en fondu
 * dès sa première image. Avec « réduire les animations », sur une connexion économe ou sans carte
 * graphique, l'image reste. Décorative : rien n'y est à lire.
 */
export function AmbientVideo({
  className,
  filmClassName,
  poster,
  files,
  isFirstScreen = false,
}: AmbientVideoProps) {
  const frame = useRef<HTMLDivElement>(null);
  const isNear = useIsNearViewport(frame, APPROACH_PX);
  const isIdle = useIsPageIdle();
  const isReduced = useReducedMotion() === true;
  const [isPlaying, setIsPlaying] = useState(false);
  const isReady = isNear && (isIdle || !isFirstScreen);
  const canPlay = isReady && !isReduced && !isConnectionFrugal() && !isRenderingLight();
  return (
    <div ref={frame} aria-hidden="true" className={className}>
      <picture>
        <source media={SMALL_SCREEN} srcSet={poster.small} />
        <img
          src={poster.large}
          alt=""
          width={poster.width}
          height={poster.height}
          loading={isFirstScreen ? "eager" : "lazy"}
          fetchPriority={isFirstScreen ? "high" : "auto"}
          decoding="async"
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
          className={classNames(filmClassName, isPlaying && "is-playing")}
        >
          {files.map((file) => (
            <source
              key={file.src}
              media={file.isSmall === true ? SMALL_SCREEN : undefined}
              src={file.src}
              type={file.type}
            />
          ))}
        </video>
      )}
    </div>
  );
}
