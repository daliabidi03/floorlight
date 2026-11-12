/** Un morceau de texte de l'accueil : romain, italique, ou la police script (trois fois au plus). */
export interface WordsPart {
  text: string;
  voice?: "italic" | "script";
}
