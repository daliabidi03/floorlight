/** La longueur d'un texte de liste montré tel quel (docs/02, règle n° 1). */
export const BRIEF_MAX_WORDS = 12;

/** Le nombre de mots d'un texte, comme l'audit de la règle n° 1 les compte. */
export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}
