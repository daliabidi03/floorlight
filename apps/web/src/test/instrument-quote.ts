import { waitFor } from "@testing-library/react";

/**
 * Le cours de l'en-tête d'une fiche (EXT-242). Le bandeau des cotations montre aussi l'instrument,
 * deux fois pour sa boucle : sous charge il arrive avant l'en-tête, et une recherche sur tout
 * l'écran trouvait trois cours (preuve du 28/11). Le cours se lit donc dans l'en-tête.
 */
export async function findHeaderQuote(): Promise<HTMLElement> {
  return waitFor(() => {
    const quote = document.querySelector<HTMLElement>('[data-instrument-quote="header"]');
    if (quote === null) {
      throw new Error("le cours de l'en-tête de la fiche n'est pas encore affiché");
    }
    return quote;
  });
}
