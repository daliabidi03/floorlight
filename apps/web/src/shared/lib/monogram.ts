/** Teintes des séries (docs/02 §3) : un monogramme garde toujours la même, tirée de son symbole. */
const TONES = ["--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5", "--chart-6"];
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
