import { AmbientVideo, type VideoFile } from "./AmbientVideo";

const POSTER = {
  small: "/media/hero/hero-poster-640.webp",
  large: "/media/hero/hero-poster-1280.webp",
  width: 1280,
  height: 720,
};

const FILES: VideoFile[] = [
  { src: "/media/hero/hero-640.webm", type: "video/webm", isSmall: true },
  { src: "/media/hero/hero-640.mp4", type: "video/mp4", isSmall: true },
  { src: "/media/hero/hero-1280.webm", type: "video/webm" },
  { src: "/media/hero/hero-1280.mp4", type: "video/mp4" },
];

/**
 * Le port de Hong Kong de nuit (ADR-033 D2, vidéo de Lam Bill sur Pexels, créditée sur la page des
 * sources), dans l'étage de fin de l'accueil (ADR-116) : la journée ouverte sur des tours en plein
 * soleil se termine la nuit.
 */
export function RevealVideo() {
  return (
    <AmbientVideo
      className="d-reveal__video"
      filmClassName="d-reveal__film"
      poster={POSTER}
      files={FILES}
    />
  );
}
