/** Le lien de la vidéo du premier écran : son auteur et sa page d'origine. */
export const HERO_VIDEO_URL = "https://www.pexels.com/video/hong-kong-city-at-night-7206746/";

/** Le crédit de la vidéo, discret, au pied du premier écran (ADR-033 D2). */
export function MediaCredit() {
  return (
    <p className="mt-3 text-right text-xs text-text-muted">
      Vidéo :{" "}
      <a
        href={HERO_VIDEO_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-dotted underline-offset-4 hover:text-text"
      >
        Lam Bill, Pexels
      </a>
    </p>
  );
}
