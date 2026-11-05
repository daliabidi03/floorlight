/**
 * Un monogramme garde toujours la même teinte, tirée de son symbole. Des bleus, un violet et un
 * gris : jamais de vert ni de rouge, une pastille ne doit pas se lire comme un gain ou une perte
 * à côté d'un cours qui évolue en sens contraire (ADR-033 D5).
 */
export const TONES = ["--chart-1", "--chart-5", "--accent", "--ray-cash"];
const MAX_LETTERS = 3;

/** Toujours la même teinte pour un même symbole (somme des codes de ses caractères). */
export function toneOf(symbol: string): string {
  let sum = 0;
  for (let index = 0; index < symbol.length; index += 1) {
    sum += symbol.charCodeAt(index);
  }
  return TONES[sum % TONES.length] ?? "--chart-5";
}

/** Les lettres du monogramme : le symbole, sans ses tirets, au plus trois caractères. */
export function lettersOf(symbol: string): string {
  return symbol
    .replace(/[^A-Z0-9]/gi, "")
    .slice(0, MAX_LETTERS)
    .toUpperCase();
}
